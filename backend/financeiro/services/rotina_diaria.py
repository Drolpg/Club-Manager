"""Rotina diária idempotente de geração de recorrências e monitoramento de cobranças."""

import logging
from datetime import date, timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone

from acesso import public as acesso
from auditoria import public as auditoria
from financeiro.domain.competencia import (
    Periodicidade,
    RecorrenciaParaGeracao,
    SuspensaoParaVerificacao,
    competencias_a_gerar,
    suspensa_na_data,
)
from financeiro.domain.transicoes import SituacaoCobranca, SituacaoSaida, data_limite_convocacao
from financeiro.models import Cobranca, Recorrencia, Saida, SituacaoSuspensao, Suspensao
from financeiro.services import avisos
from kernel.dinheiro import Dinheiro

logger = logging.getLogger(__name__)


def _encerrar_suspensoes_vencidas(hoje: date) -> int:
    ids = list(
        Suspensao.objects.filter(situacao=SituacaoSuspensao.VIGENTE, fim__lt=hoje).values_list(
            "id", flat=True
        )
    )
    encerradas = 0
    for sid in ids:
        with transaction.atomic():
            suspensao = Suspensao.objects.select_for_update().get(pk=sid)
            if suspensao.encerrar_vencida(hoje, agora=timezone.now()):
                auditoria.registrar(
                    acao="SUSPENSAO_ENCERRADA",
                    ator_id=None,
                    item_tipo="suspensao",
                    item_id=suspensao.id,
                    dados={
                        "fim": suspensao.fim.isoformat() if suspensao.fim else None,
                        "data_referencia": hoje.isoformat(),
                    },
                )
                encerradas += 1
    return encerradas


def _gerar_para_competencia(rec: Recorrencia, codigo: str, vencimento: date, hoje: date) -> bool:
    with transaction.atomic():
        if Cobranca.objects.filter(recorrencia=rec, competencia=codigo).exists():
            return False
        try:
            with transaction.atomic():
                cobranca = Cobranca.criar(
                    devedor_id=rec.devedor_id,
                    categoria=rec.categoria,
                    descricao=rec.descricao,
                    valor=Dinheiro(rec.valor),
                    vencimento=vencimento,
                    limite_de_inadimplencia=rec.limite_de_inadimplencia,
                    chave_pix=rec.chave_pix,
                    hoje=hoje,
                    recorrencia=rec,
                    competencia=codigo,
                )
        except IntegrityError:
            return False
        auditoria.registrar(
            acao="COBRANCA_GERADA_RECORRENCIA",
            ator_id=None,
            item_tipo="cobranca",
            item_id=cobranca.id,
            dados={
                "recorrencia_id": str(rec.id),
                "competencia": codigo,
                "valor": str(cobranca.valor),
                "chave_pix_id": str(cobranca.chave_pix_id),
            },
        )
        avisos.cobranca_criada(cobranca)
        return True


def _parada(rec: Recorrencia) -> bool:
    """A chave Pix ou a categoria foi desativada antes de isso ser recusado: nada é gerado até trocá-la.

    Fica no log a cada passada, só com o identificador, até alguém corrigir a recorrência.
    """
    inativas = [
        nome for nome, item in (("categoria", rec.categoria), ("chave_pix", rec.chave_pix)) if not item.ativa
    ]
    if not inativas:
        return False
    logger.warning(
        "financeiro.rotina_diaria.recorrencia_parada recorrencia_id=%s inativas=%s",
        rec.id,
        ",".join(inativas),
    )
    return True


def _gerar_cobrancas_recorrentes(hoje: date) -> tuple[int, int]:
    """Devolve quantas cobranças gerou e quantas recorrências estão paradas."""
    geradas = paradas = 0
    recorrencias = Recorrencia.objects.filter(ativa=True).select_related("categoria", "chave_pix")
    for rec in recorrencias:
        devedor = acesso.usuario_por_id(rec.devedor_id)
        if devedor is None or not devedor.ativo:
            continue
        if _parada(rec):
            paradas += 1
            continue
        elegiveis = competencias_a_gerar(
            RecorrenciaParaGeracao(
                id=rec.id,
                periodicidade=Periodicidade(rec.periodicidade),
                dia_vencimento=rec.dia_vencimento,
                mes_vencimento=rec.mes_vencimento,
                antecedencia_dias=rec.antecedencia_dias,
                a_partir_de=rec.a_partir_de,
            ),
            hoje,
        )
        if not elegiveis:
            continue
        suspensoes = [
            SuspensaoParaVerificacao(
                recorrencia_id=s.recorrencia_id,
                inicio=s.inicio,
                fim=s.fim,
                vigente=True,
            )
            for s in Suspensao.objects.filter(diretor_id=rec.devedor_id, situacao=SituacaoSuspensao.VIGENTE)
        ]
        for item in elegiveis:
            if suspensa_na_data(suspensoes, rec.id, item.vencimento):
                continue
            if _gerar_para_competencia(rec, item.codigo, item.vencimento, hoje):
                geradas += 1
    return geradas, paradas


def _enviar_lembretes_3_dias(hoje: date) -> int:
    limite = hoje + timedelta(days=3)
    ids = list(
        Cobranca.objects.filter(
            situacao=SituacaoCobranca.ABERTA,
            lembrete_3_dias_em__isnull=True,
            vencimento__gt=hoje,
            vencimento__lte=limite,
        ).values_list("id", flat=True)
    )
    enviados = 0
    for cid in ids:
        with transaction.atomic():
            cobranca = Cobranca.objects.select_for_update().get(pk=cid)
            if cobranca.marcar_lembrete_3_dias(hoje):
                avisos.lembrete_3_dias(cobranca)
                enviados += 1
    return enviados


def _enviar_lembretes_vencimento(hoje: date) -> int:
    ids = list(
        Cobranca.objects.filter(
            situacao=SituacaoCobranca.ABERTA,
            lembrete_vencimento_em__isnull=True,
            vencimento=hoje,
        ).values_list("id", flat=True)
    )
    enviados = 0
    for cid in ids:
        with transaction.atomic():
            cobranca = Cobranca.objects.select_for_update().get(pk=cid)
            if cobranca.marcar_lembrete_vencimento(hoje):
                avisos.lembrete_vencimento(cobranca)
                enviados += 1
    return enviados


def _marcar_atrasadas(hoje: date) -> int:
    ids = list(
        Cobranca.objects.filter(
            situacao=SituacaoCobranca.ABERTA,
            vencimento__lt=hoje,
        ).values_list("id", flat=True)
    )
    marcadas = 0
    for cid in ids:
        with transaction.atomic():
            cobranca = Cobranca.objects.select_for_update().get(pk=cid)
            if cobranca.marcar_atraso(hoje):
                auditoria.registrar(
                    acao="COBRANCA_ATRASADA",
                    ator_id=None,
                    item_tipo="cobranca",
                    item_id=cobranca.id,
                    dados={
                        "vencimento": cobranca.vencimento.isoformat(),
                        "data_referencia": hoje.isoformat(),
                    },
                )
                avisos.cobranca_atrasada(cobranca)
                marcadas += 1
    return marcadas


def _convocar_inadimplentes(hoje: date) -> int:
    ids = list(
        Cobranca.objects.filter(
            situacao=SituacaoCobranca.ATRASADA,
            convocacao__isnull=True,
        ).values_list("id", flat=True)
    )
    convocadas = 0
    for cid in ids:
        with transaction.atomic():
            cobranca = Cobranca.objects.select_for_update().get(pk=cid)
            limite = data_limite_convocacao(
                cobranca.vencimento,
                cobranca.limite_de_inadimplencia,
                cobranca.dias_pausados_inadimplencia,
            )
            if hoje < limite:
                continue
            conv = cobranca.convocar(agora=timezone.now())
            if conv is not None:
                auditoria.registrar(
                    acao="COBRANCA_DEVEDOR_CONVOCADO",
                    ator_id=None,
                    item_tipo="cobranca",
                    item_id=cobranca.id,
                    dados={
                        "data_limite": limite.isoformat(),
                        "data_referencia": hoje.isoformat(),
                    },
                )
                avisos.devedor_convocado(cobranca)
                convocadas += 1
    return convocadas


def _lembrar_prestacoes_pendentes(hoje: date) -> tuple[int, int]:
    ids = list(
        Saida.objects.filter(
            situacao=SituacaoSaida.RECURSO_ENVIADO.value,
            primeiro_envio_em__isnull=False,
        ).values_list("id", flat=True)
    )
    lembretes_5 = 0
    avisos_7 = 0
    for sid in ids:
        with transaction.atomic():
            saida = Saida.objects.select_for_update().get(pk=sid)
            if saida.marcar_lembrete_5_dias(hoje):
                avisos.prestacao_lembrete_5_dias(saida)
                lembretes_5 += 1
            if saida.marcar_aviso_7_dias(hoje):
                auditoria.registrar(
                    acao="PRESTACAO_ATRASADA_NOTIFICADA",
                    ator_id=None,
                    item_tipo="saida",
                    item_id=saida.id,
                    dados={"data_referencia": hoje.isoformat()},
                )
                avisos.prestacao_vencida(saida)
                avisos_7 += 1
    return lembretes_5, avisos_7


def executar(hoje: date | None = None) -> dict[str, int]:
    """Executa toda a rotina diária financeira de forma idempotente para `hoje`."""
    data_ref = hoje or timezone.localdate()
    lembretes_5, avisos_7 = _lembrar_prestacoes_pendentes(data_ref)
    suspensoes = _encerrar_suspensoes_vencidas(data_ref)
    geradas, paradas = _gerar_cobrancas_recorrentes(data_ref)
    return {
        "suspensoes_encerradas": suspensoes,
        "recorrencias_geradas": geradas,
        "recorrencias_paradas": paradas,
        "lembretes_3_dias": _enviar_lembretes_3_dias(data_ref),
        "lembretes_vencimento": _enviar_lembretes_vencimento(data_ref),
        "atrasadas": _marcar_atrasadas(data_ref),
        "convocadas": _convocar_inadimplentes(data_ref),
        "prestacoes_lembrete_5_dias": lembretes_5,
        "prestacoes_aviso_7_dias": avisos_7,
    }
