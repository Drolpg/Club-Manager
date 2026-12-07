"""Envio de um push pelo provedor. É chamado pela tarefa, depois do commit (RF-158, RF-161; ADR-024).

Só o envio pendente sai. A linha fica travada durante o pedido ao provedor: uma segunda execução (a
varredura junto com a tarefa) espera e encontra a situação já gravada, e cada execução faz no máximo um
pedido. O mesmo envio só sai duas vezes se o processo cair depois da resposta do provedor e antes da gravação.
A transação fica aberta até o tempo limite do pedido (10 s); com um worker só, ninguém mais disputa a linha.
"""

import logging
import uuid
from datetime import datetime

from django.db import transaction
from django.db.models import F
from django.utils import timezone

from acesso import public as acesso
from notificacoes import tipos
from notificacoes.domain.push import canal_do_android
from notificacoes.models import EnvioDePush, MotivoDaDesativacao, MotivoDoPush, SituacaoDoPush
from notificacoes.provedor_de_push import FalhaPassageiraDoPush, PedidoDePush, TipoDeResultado, obter_provedor

logger = logging.getLogger(__name__)


def _motivo_para_dispensar(envio: EnvioDePush, agora: datetime) -> str | None:
    destinatario = acesso.usuario_por_id(envio.notificacao.destinatario_id)
    if destinatario is None or not destinatario.ativo:
        return MotivoDoPush.DESTINATARIO_INATIVO
    if envio.aparelho.desativado_em is not None:
        return MotivoDoPush.APARELHO_INATIVO
    if not acesso.sessao_do_aplicativo_vale(envio.aparelho.sessao_id, agora=agora):
        return MotivoDoPush.SESSAO_SEM_VALIDADE
    return None


def _pedido(envio: EnvioDePush) -> PedidoDePush:
    notificacao = envio.notificacao
    texto = tipos.obter(notificacao.tipo).push
    if texto is None:
        raise ValueError(f"Tipo de notificação sem texto do push: {notificacao.tipo!r}.")
    return PedidoDePush(
        token_de_push=envio.aparelho.token_de_push,
        titulo=texto.titulo,
        texto=texto.texto,
        notificacao_id=notificacao.id,
        canal=canal_do_android(pede_acao=notificacao.pede_acao),
        pede_acao=notificacao.pede_acao,
    )


def _enviar_travado(envio_id: uuid.UUID, agora: datetime) -> None:
    envio = (
        EnvioDePush.objects.select_for_update(of=("self",))
        .select_related("aparelho", "notificacao")
        .filter(pk=envio_id)
        .first()
    )
    if envio is None or envio.situacao != SituacaoDoPush.PENDENTE:
        return
    envio.tentativas += 1
    motivo = _motivo_para_dispensar(envio, agora)
    provedor = obter_provedor()
    if motivo is None and provedor is None:
        motivo = MotivoDoPush.PROVEDOR_NAO_CONFIGURADO
    if motivo is not None or provedor is None:
        if motivo == MotivoDoPush.SESSAO_SEM_VALIDADE:
            _desativar_aparelho(envio, agora, MotivoDaDesativacao.SESSAO_SEM_VALIDADE)
        envio.dispensar(motivo or MotivoDoPush.PROVEDOR_NAO_CONFIGURADO)
        envio.save(update_fields=["situacao", "motivo", "tentativas"])
        return
    resultado = provedor.enviar(_pedido(envio))
    if resultado is TipoDeResultado.ACEITO:
        envio.marcar_enviado(agora)
    else:
        envio.falhar(MotivoDoPush.TOKEN_RECUSADO)
        _desativar_aparelho(envio, agora, MotivoDaDesativacao.TOKEN_RECUSADO)
    envio.save(update_fields=["situacao", "motivo", "tentativas", "enviado_em"])


def _desativar_aparelho(envio: EnvioDePush, agora: datetime, motivo: str) -> None:
    aparelho = envio.aparelho
    if aparelho.desativar(agora=agora, motivo=motivo):
        aparelho.save(update_fields=["desativado_em", "motivo_da_desativacao", "token_de_push"])


def enviar(envio_id: uuid.UUID, *, agora: datetime | None = None) -> None:
    """Envia o push de um envio pendente. Falha passageira sobe para a tarefa tentar de novo."""
    momento = agora or timezone.now()
    try:
        with transaction.atomic():
            _enviar_travado(envio_id, momento)
    except FalhaPassageiraDoPush as erro:
        # A transação foi desfeita; a tentativa fica contada numa gravação própria.
        EnvioDePush.objects.filter(pk=envio_id, situacao=SituacaoDoPush.PENDENTE).update(
            tentativas=F("tentativas") + 1
        )
        logger.warning("Falha passageira ao enviar o push %s: %s", envio_id, erro)
        raise


def registrar_falha(envio_id: uuid.UUID) -> None:
    """Grava `FALHOU` quando a tarefa desistiu. A notificação continua na caixa do destinatário."""
    EnvioDePush.objects.filter(pk=envio_id, situacao=SituacaoDoPush.PENDENTE).update(
        situacao=SituacaoDoPush.FALHOU, motivo=MotivoDoPush.TENTATIVAS_ESGOTADAS
    )
