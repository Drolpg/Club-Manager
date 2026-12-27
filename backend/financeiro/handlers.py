"""Tratadores de eventos de integração de contextos inferiores para o módulo financeiro."""

import uuid
from datetime import datetime

from django.utils import timezone

from acesso import public as acesso
from aprovacoes import public as aprovacoes
from auditoria import public as auditoria
from financeiro.domain.transicoes import SituacaoCobranca, SituacaoSaida
from financeiro.erros import erro
from financeiro.models import (
    CategoriaFinanceira,
    Cobranca,
    Complemento,
    Cotacao,
    Saida,
    SituacaoComplemento,
    SituacaoSuspensao,
    Suspensao,
)
from financeiro.services import avisos, orcamentos
from financeiro.tipos import OrcamentoDeEventoMudou
from kernel import events
from kernel.dinheiro import Dinheiro

_RECUSA_DEPOIS_DO_ENVIO = {
    aprovacoes.Acontecimento.CANCELADA: "NAO_PODE_CANCELAR",
    aprovacoes.Acontecimento.EDITADA: "NAO_PODE_EDITAR",
}


# O que ainda está em andamento, para quem deve e para quem pediu o gasto.
_COBRANCAS_EM_ANDAMENTO = (
    SituacaoCobranca.ABERTA,
    SituacaoCobranca.EM_VALIDACAO,
    SituacaoCobranca.ATRASADA,
)
_SAIDAS_EM_ANDAMENTO = (
    SituacaoSaida.AGUARDANDO_ENVIO,
    SituacaoSaida.RECURSO_ENVIADO,
    SituacaoSaida.EM_CONFERENCIA,
)


def _cobrancas_em_andamento(usuario_id: uuid.UUID) -> int:
    return Cobranca.objects.filter(devedor_id=usuario_id, situacao__in=_COBRANCAS_EM_ANDAMENTO).count()


def _saidas_em_andamento(usuario_id: uuid.UUID) -> int:
    return Saida.objects.filter(solicitante_id=usuario_id, situacao__in=_SAIDAS_EM_ANDAMENTO).count()


def ao_desativar_usuario(evento: acesso.UsuarioDesativado) -> None:
    """Encerra suspensões vigentes e avisa o financeiro das cobranças e das saídas que ficaram abertas."""
    # Com trava: a rotina diária também encerra a suspensão, quando o período acaba.
    suspensoes = Suspensao.objects.select_for_update().filter(
        diretor_id=evento.usuario_id, situacao=SituacaoSuspensao.VIGENTE
    )
    for suspensao in suspensoes:
        suspensao.encerrar(por_id=None, agora=evento.desativado_em)
        auditoria.registrar(
            acao="SUSPENSAO_ENCERRADA_DESATIVACAO",
            ator_id=None,
            item_tipo="suspensao",
            item_id=suspensao.id,
            dados={"diretor_id": str(evento.usuario_id)},
        )

    cobrancas_abertas = _cobrancas_em_andamento(evento.usuario_id)
    if cobrancas_abertas > 0:
        avisos.diretor_desativado_com_cobrancas(
            evento.usuario_id,
            evento.desativado_em,
            cobrancas_abertas,
        )

    saidas_abertas = _saidas_em_andamento(evento.usuario_id)
    if saidas_abertas > 0:
        avisos.diretor_desativado_com_saidas(evento.usuario_id, evento.desativado_em, saidas_abertas)


def ao_pedir_anonimizacao(evento: acesso.AnonimizacaoPedida) -> None:
    """Recusa enquanto houver dívida ou prestação de contas: ainda é preciso falar com a pessoa (RN-039)."""
    cobrancas = _cobrancas_em_andamento(evento.usuario_id)
    saidas = _saidas_em_andamento(evento.usuario_id)
    if cobrancas or saidas:
        raise erro("CONTA_COM_PENDENCIAS", details={"cobrancas": cobrancas, "saidas": saidas})


def _complemento_do_pedido(mudanca: aprovacoes.MudancaDeSolicitacao) -> Complemento | None:
    """O complemento do pedido, com a saída e ele travados, ou nulo se o pedido é de um gasto inicial.

    É complemento quem tem o registro `Complemento`, e não quem traz `saida_origem_id` no conteúdo: o reenvio
    pela tela de aprovações monta o conteúdo sem esse campo (RF-079).

    Ordem das travas em toda ação sobre um complemento: pedido (o motor já o travou), saída, complemento.
    """
    comp = Complemento.objects.filter(solicitacao_id=mudanca.solicitacao_id).first()
    if comp is None:
        return None
    # Antes de travar a saída: a liquidação trava a saída e só depois os pedidos já enviados.
    codigo = _RECUSA_DEPOIS_DO_ENVIO.get(mudanca.acontecimento)
    if codigo is not None:
        comp.exigir_sem_envio(codigo)
    saida = Saida.objects.select_for_update().get(pk=comp.saida_id)
    comp = Complemento.objects.select_for_update().get(pk=comp.pk)
    comp.saida = saida
    return comp


def _auditar_complemento(
    mudanca: aprovacoes.MudancaDeSolicitacao, comp: Complemento, acao: str, **dados: str
) -> None:
    auditoria.registrar(
        ator_id=mudanca.ator_id,
        acao=acao,
        item_tipo="saida",
        item_id=comp.saida_id,
        dados={"complemento_id": str(comp.id), "solicitacao_id": str(mudanca.solicitacao_id), **dados},
    )


def _tratar_complemento(mudanca: aprovacoes.MudancaDeSolicitacao, comp: Complemento, agora: datetime) -> None:
    """O complemento segue o pedido dele até o envio. Só há registro e aviso quando ele muda de fato."""
    acontecimento = mudanca.acontecimento
    aguardava_envio, valor_aprovado = comp.situacao == SituacaoComplemento.APROVADO, comp.valor

    def suspender_envio(*, volta_para_analise: bool) -> None:
        if aguardava_envio:
            avisos.envio_suspenso(
                comp.saida,
                ator_id=mudanca.ator_id,
                volta_para_analise=volta_para_analise,
                chave=f"{comp.id}:{mudanca.versao}:{acontecimento.value}",
                complemento=avisos.reais(valor_aprovado),
            )

    if acontecimento == aprovacoes.Acontecimento.APROVADA and comp.aprovar(agora, valor=mudanca.valor):
        _auditar_complemento(mudanca, comp, "COMPLEMENTO_APROVADO", valor=str(comp.valor))
        avisos.complemento_aprovado(comp.saida, comp, versao=mudanca.versao)
    elif acontecimento == aprovacoes.Acontecimento.RECUSADA and comp.recusar(agora):
        _auditar_complemento(mudanca, comp, "COMPLEMENTO_RECUSADO")
    elif acontecimento == aprovacoes.Acontecimento.CANCELADA and comp.cancelar(agora):
        _auditar_complemento(mudanca, comp, "COMPLEMENTO_CANCELADO")
        suspender_envio(volta_para_analise=False)
    elif acontecimento in (
        aprovacoes.Acontecimento.EDITADA,
        aprovacoes.Acontecimento.REABERTA,
    ) and comp.reabrir(valor=mudanca.valor):
        _auditar_complemento(mudanca, comp, "COMPLEMENTO_REABERTO", valor=str(comp.valor))
        suspender_envio(volta_para_analise=True)


def _tratar_saida_inicial(
    mudanca: aprovacoes.MudancaDeSolicitacao,
    info: aprovacoes.SolicitacaoInfo,
    agora: datetime,
) -> None:
    conteudo = info.conteudo
    if mudanca.acontecimento == aprovacoes.Acontecimento.APROVADA:
        ja_existe = Saida.objects.filter(
            solicitacao_id=mudanca.solicitacao_id, versao_aprovada=mudanca.versao
        ).exists()
        if ja_existe:
            return
        if conteudo.get("saida_origem_id"):
            # A segunda barreira: um pedido de antes de `conferir_origem`, que diz ser complemento e não é.
            raise erro(
                "COMPLEMENTO_ACIMA_DA_DIFERENCA",
                mensagem="Este complemento não foi pedido pela saída. Recuse-o; quem pediu o refaz na saída.",
            )
        valor = mudanca.valor or (Dinheiro(info.valor) if info.valor is not None else None)
        if valor is None:
            raise ValueError("Solicitação de gasto aprovada sem valor definido.")
        categoria = CategoriaFinanceira.objects.get(pk=uuid.UUID(str(conteudo["categoria_id"])))
        cot_raw = conteudo.get("cotacao_id")
        cotacao = Cotacao.objects.filter(pk=uuid.UUID(str(cot_raw))).first() if cot_raw else None
        evento_id = orcamentos.evento_do_orcamento(mudanca.solicitacao_id)
        saida = Saida.abrir(
            solicitacao_id=mudanca.solicitacao_id,
            versao_aprovada=mudanca.versao,
            solicitante_id=info.solicitante_id,
            categoria=categoria,
            setor_id=uuid.UUID(str(conteudo["setor_id"])),
            setor_nome=str(conteudo.get("setor_nome") or ""),
            descricao=str(conteudo["descricao"]),
            valor_aprovado=valor,
            evento_id=evento_id,
            cotacao=cotacao,
        )
        auditoria.registrar(
            ator_id=mudanca.ator_id,
            acao="SAIDA_ABERTA",
            item_tipo="saida",
            item_id=saida.id,
            dados={
                "solicitacao_id": str(mudanca.solicitacao_id),
                "versao": mudanca.versao,
                "valor": str(saida.valor_aprovado),
            },
        )
        avisos.saida_aguardando_envio(saida)
        return

    if mudanca.acontecimento in (
        aprovacoes.Acontecimento.CANCELADA,
        aprovacoes.Acontecimento.EDITADA,
        aprovacoes.Acontecimento.RETIRADA,
        aprovacoes.Acontecimento.RECUSADA,
        aprovacoes.Acontecimento.REABERTA,
        aprovacoes.Acontecimento.CONTESTADA,
    ):
        saida_ativa = (
            Saida.objects.select_for_update()
            .filter(solicitacao_id=mudanca.solicitacao_id)
            .exclude(situacao__in=[SituacaoSaida.CANCELADA.value, SituacaoSaida.ESTORNADA.value])
            .first()
        )
        if saida_ativa is not None:
            saida_ativa.cancelar(agora=agora)
            auditoria.registrar(
                ator_id=mudanca.ator_id,
                acao="SAIDA_CANCELADA",
                item_tipo="saida",
                item_id=saida_ativa.id,
                dados={
                    "solicitacao_id": str(mudanca.solicitacao_id),
                    "acontecimento": mudanca.acontecimento.value,
                },
            )
            avisos.envio_suspenso(
                saida_ativa,
                ator_id=mudanca.ator_id,
                volta_para_analise=mudanca.acontecimento
                not in (aprovacoes.Acontecimento.CANCELADA, aprovacoes.Acontecimento.RECUSADA),
                chave=str(saida_ativa.id),
            )


def ao_mudar_solicitacao_de_gasto(mudanca: aprovacoes.MudancaDeSolicitacao) -> None:
    """Reage às decisões/cancelamentos de solicitações `financeiro.gasto` na mesma transação."""
    info = aprovacoes.obter_solicitacao(mudanca.solicitacao_id)
    agora = timezone.now()
    comp = _complemento_do_pedido(mudanca)
    if comp is not None:
        _tratar_complemento(mudanca, comp, agora)
    else:
        _tratar_saida_inicial(mudanca, info, agora)

    evento_id = orcamentos.evento_do_orcamento(mudanca.solicitacao_id)
    if evento_id is not None:
        events.publish(
            OrcamentoDeEventoMudou(
                evento_id=evento_id,
                solicitacao_id=mudanca.solicitacao_id,
                acontecimento=mudanca.acontecimento.value,
                versao=mudanca.versao,
                valor=mudanca.valor.quantia if mudanca.valor is not None else None,
                aprovador_id=mudanca.ator_id,
            )
        )


def registrar() -> None:
    """Inscreve os tratadores de integração no barramento em processo (ADR-003)."""
    events.subscribe(acesso.UsuarioDesativado, ao_desativar_usuario)
    events.subscribe(acesso.AnonimizacaoPedida, ao_pedir_anonimizacao)
