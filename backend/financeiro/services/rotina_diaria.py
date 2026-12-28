"""Rotina diária idempotente de geração de recorrências e monitoramento de cobranças.

Cada item e cada passo são isolados: o erro de um vai para o log, entra na contagem e não impede os outros. O
que falhou continua por fazer, e a passada seguinte tenta de novo.
"""

import logging
import traceback
import uuid
from collections import Counter
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from datetime import date, timedelta
from pathlib import Path

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from acesso import public as acesso
from auditoria import public as auditoria
from financeiro.domain.competencia import (
    CompetenciaElegivel,
    Periodicidade,
    RecorrenciaParaGeracao,
    SuspensaoParaVerificacao,
    competencias_a_gerar,
    competencias_vencidas,
    suspensa_na_data,
)
from financeiro.domain.transicoes import SituacaoCobranca, SituacaoSaida, data_limite_convocacao
from financeiro.models import Cobranca, Recorrencia, Saida, SituacaoSuspensao, Suspensao
from financeiro.services import avisos
from kernel.dinheiro import Dinheiro

logger = logging.getLogger(__name__)

CONTADORES = (
    "suspensoes_encerradas",
    "recorrencias_geradas",
    "recorrencias_paradas",
    "competencias_perdidas",
    "lembretes_3_dias",
    "lembretes_vencimento",
    "atrasadas",
    "convocadas",
    "prestacoes_lembrete_5_dias",
    "prestacoes_aviso_7_dias",
    "erros",
)


# Por quantos dias a competência que venceu sem cobrança continua no log e na contagem.
DIAS_DA_PERDIDA = 31


def _onde(erro: Exception) -> str:
    """O arquivo e a linha do código do projeto em que o erro saiu."""
    raiz = Path(settings.BASE_DIR)
    do_projeto = [
        quadro
        for quadro in traceback.extract_tb(erro.__traceback__)
        if Path(quadro.filename).is_relative_to(raiz) and "site-packages" not in quadro.filename
    ]
    return f"{Path(do_projeto[-1].filename).name}:{do_projeto[-1].lineno}" if do_projeto else "?"


class _Passada:
    """Uma execução da rotina: a data de referência e o que ela contou."""

    def __init__(self, hoje: date) -> None:
        self.hoje = hoje
        self.contagem: Counter[str] = Counter()

    @contextmanager
    def isolar(self, passo: str, item_id: uuid.UUID | None = None) -> Iterator[None]:
        """Sem o texto do erro nem a pilha, que podem citar dado pessoal: só a classe e o lugar (RNF-13)."""
        try:
            yield
        except Exception as erro:
            self.contagem["erros"] += 1
            logger.error(
                "financeiro.rotina_diaria.falhou passo=%s item_id=%s erro=%s onde=%s",
                passo,
                item_id,
                type(erro).__name__,
                _onde(erro),
            )


def _encerrar_suspensoes_vencidas(passada: _Passada) -> None:
    hoje = passada.hoje
    ids = list(
        Suspensao.objects.filter(situacao=SituacaoSuspensao.VIGENTE, fim__lt=hoje).values_list(
            "id", flat=True
        )
    )
    for sid in ids:
        with passada.isolar("suspensoes", sid), transaction.atomic():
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
                passada.contagem["suspensoes_encerradas"] += 1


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


def _periodos_cobertos(suspensoes: list[Suspensao]) -> list[SuspensaoParaVerificacao]:
    """O que cada suspensão cobriu: a encerrada antes do fim só vale até o dia do encerramento."""
    periodos = []
    for suspensao in suspensoes:
        fim = suspensao.fim
        if suspensao.encerrada_em is not None:
            encerrada = timezone.localdate(suspensao.encerrada_em)
            fim = encerrada if fim is None else min(fim, encerrada)
        if fim is not None and fim < suspensao.inicio:
            # Encerrada antes de começar: não cobriu dia nenhum.
            continue
        periodos.append(
            SuspensaoParaVerificacao(
                recorrencia_id=suspensao.recorrencia_id, inicio=suspensao.inicio, fim=fim, vigente=True
            )
        )
    return periodos


def _registrar_perdidas(
    passada: _Passada,
    rec: Recorrencia,
    vencidas: list[CompetenciaElegivel],
    suspensoes: list[SuspensaoParaVerificacao],
) -> None:
    """A competência que venceu sem ser gerada: a recorrência nasceu tarde no dia, ou o servidor parou.

    Não gera a cobrança já vencida; quem opera o financeiro cria uma avulsa.
    """
    geradas = set(
        Cobranca.objects.filter(recorrencia=rec, competencia__in=[v.codigo for v in vencidas]).values_list(
            "competencia", flat=True
        )
    )
    for vencida in vencidas:
        if vencida.codigo in geradas or suspensa_na_data(suspensoes, rec.id, vencida.vencimento):
            continue
        passada.contagem["competencias_perdidas"] += 1
        logger.warning(
            "financeiro.rotina_diaria.competencia_perdida recorrencia_id=%s competencia=%s vencimento=%s",
            rec.id,
            vencida.codigo,
            vencida.vencimento.isoformat(),
        )


def _gerar_da_recorrencia(passada: _Passada, rec: Recorrencia) -> None:
    hoje = passada.hoje
    devedor = acesso.usuario_por_id(rec.devedor_id)
    if devedor is None or not devedor.ativo:
        return
    if _parada(rec):
        passada.contagem["recorrencias_paradas"] += 1
        return
    dados = RecorrenciaParaGeracao(
        id=rec.id,
        periodicidade=Periodicidade(rec.periodicidade),
        dia_vencimento=rec.dia_vencimento,
        mes_vencimento=rec.mes_vencimento,
        antecedencia_dias=rec.antecedencia_dias,
        a_partir_de=rec.a_partir_de,
    )
    # A recorrência que a rotina ainda não conhecia não perdeu nada.
    desde = max(hoje - timedelta(days=DIAS_DA_PERDIDA), timezone.localdate(rec.criada_em))
    perdidas = competencias_vencidas(dados, desde=desde, hoje=hoje)
    elegiveis = competencias_a_gerar(dados, hoje)
    if not elegiveis and not perdidas:
        return
    suspensoes = list(Suspensao.objects.filter(diretor_id=rec.devedor_id))
    vigentes = _periodos_cobertos([s for s in suspensoes if s.situacao == SituacaoSuspensao.VIGENTE])
    for item in elegiveis:
        if suspensa_na_data(vigentes, rec.id, item.vencimento):
            continue
        if _gerar_para_competencia(rec, item.codigo, item.vencimento, hoje):
            passada.contagem["recorrencias_geradas"] += 1
    _registrar_perdidas(passada, rec, perdidas, _periodos_cobertos(suspensoes))


def _gerar_cobrancas_recorrentes(passada: _Passada) -> None:
    for rec in Recorrencia.objects.filter(ativa=True).select_related("categoria", "chave_pix"):
        with passada.isolar("recorrencias", rec.id):
            _gerar_da_recorrencia(passada, rec)


def _enviar_lembretes_3_dias(passada: _Passada) -> None:
    hoje = passada.hoje
    limite = hoje + timedelta(days=3)
    ids = list(
        Cobranca.objects.filter(
            situacao=SituacaoCobranca.ABERTA,
            lembrete_3_dias_em__isnull=True,
            vencimento__gt=hoje,
            vencimento__lte=limite,
        ).values_list("id", flat=True)
    )
    for cid in ids:
        with passada.isolar("lembretes_3_dias", cid), transaction.atomic():
            cobranca = Cobranca.objects.select_for_update().get(pk=cid)
            if cobranca.marcar_lembrete_3_dias(hoje):
                avisos.lembrete_3_dias(cobranca, hoje)
                passada.contagem["lembretes_3_dias"] += 1


def _enviar_lembretes_vencimento(passada: _Passada) -> None:
    hoje = passada.hoje
    ids = list(
        Cobranca.objects.filter(
            situacao=SituacaoCobranca.ABERTA,
            lembrete_vencimento_em__isnull=True,
            vencimento=hoje,
        ).values_list("id", flat=True)
    )
    for cid in ids:
        with passada.isolar("lembretes_vencimento", cid), transaction.atomic():
            cobranca = Cobranca.objects.select_for_update().get(pk=cid)
            if cobranca.marcar_lembrete_vencimento(hoje):
                avisos.lembrete_vencimento(cobranca)
                passada.contagem["lembretes_vencimento"] += 1


def _marcar_atrasadas(passada: _Passada) -> None:
    hoje = passada.hoje
    ids = list(
        Cobranca.objects.filter(
            situacao=SituacaoCobranca.ABERTA,
            vencimento__lt=hoje,
        ).values_list("id", flat=True)
    )
    for cid in ids:
        with passada.isolar("atrasadas", cid), transaction.atomic():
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
                passada.contagem["atrasadas"] += 1


def _convocar_inadimplentes(passada: _Passada) -> None:
    hoje = passada.hoje
    ids = list(
        Cobranca.objects.filter(
            situacao=SituacaoCobranca.ATRASADA,
            convocacao__isnull=True,
        ).values_list("id", flat=True)
    )
    for cid in ids:
        with passada.isolar("convocacoes", cid), transaction.atomic():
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
                passada.contagem["convocadas"] += 1


def _lembrar_prestacoes_pendentes(passada: _Passada) -> None:
    hoje = passada.hoje
    ids = list(
        Saida.objects.filter(
            situacao=SituacaoSaida.RECURSO_ENVIADO.value,
            primeiro_envio_em__isnull=False,
        ).values_list("id", flat=True)
    )
    for sid in ids:
        with passada.isolar("prestacoes", sid), transaction.atomic():
            saida = Saida.objects.select_for_update().get(pk=sid)
            if saida.marcar_lembrete_5_dias(hoje):
                avisos.prestacao_lembrete_5_dias(saida)
                passada.contagem["prestacoes_lembrete_5_dias"] += 1
            if saida.marcar_aviso_7_dias(hoje):
                auditoria.registrar(
                    acao="PRESTACAO_ATRASADA_NOTIFICADA",
                    ator_id=None,
                    item_tipo="saida",
                    item_id=saida.id,
                    dados={"data_referencia": hoje.isoformat()},
                )
                avisos.prestacao_vencida(saida)
                passada.contagem["prestacoes_aviso_7_dias"] += 1


# A ordem importa: a cobrança só é convocada depois de marcada como atrasada.
_PASSOS: tuple[tuple[str, Callable[[_Passada], None]], ...] = (
    ("prestacoes", _lembrar_prestacoes_pendentes),
    ("suspensoes", _encerrar_suspensoes_vencidas),
    ("recorrencias", _gerar_cobrancas_recorrentes),
    ("lembretes_3_dias", _enviar_lembretes_3_dias),
    ("lembretes_vencimento", _enviar_lembretes_vencimento),
    ("atrasadas", _marcar_atrasadas),
    ("convocacoes", _convocar_inadimplentes),
)


def executar(hoje: date | None = None) -> dict[str, int]:
    """Executa toda a rotina diária financeira de forma idempotente para `hoje`."""
    passada = _Passada(hoje or timezone.localdate())
    for passo, fazer in _PASSOS:
        with passada.isolar(passo):
            fazer(passada)
    return {contador: passada.contagem[contador] for contador in CONTADORES}
