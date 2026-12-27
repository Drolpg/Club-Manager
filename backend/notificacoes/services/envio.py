"""Registro das notificações, agendamento do e-mail e envios de push (RF-028, RF-029, RF-158; ADR-024).

O envio de push nasce junto com a notificação, um por aparelho ativo do destinatário naquele momento, e a
decisão de enviar ou dispensar é tomada ali, como a do e-mail.
"""

import uuid
from collections.abc import Iterable, Sequence
from dataclasses import asdict, dataclass

from django.utils import timezone

from acesso import public as acesso
from kernel import fila
from notificacoes import provedor_de_push, tasks, tipos
from notificacoes.domain.envio import deve_enviar_email
from notificacoes.models import (
    AparelhoDePush,
    EnvioDePush,
    MotivoDoPush,
    Notificacao,
    PreferenciaDeAlerta,
    SituacaoDoEmail,
    SituacaoDoPush,
)


@dataclass(frozen=True)
class Destaque:
    """Um dado que o texto do aviso já diz e que o e-mail repete em linha própria, como o valor (RF-195)."""

    rotulo: str
    valor: str


def _desligaram_email_informativo(destinatario_ids: Iterable[uuid.UUID]) -> set[uuid.UUID]:
    """Quem desligou o e-mail dos informativos. Quem não tem linha usa o padrão (ligado)."""
    return set(
        PreferenciaDeAlerta.objects.filter(
            usuario_id__in=list(destinatario_ids), email_informativos=False
        ).values_list("usuario_id", flat=True)
    )


def _desligaram_push(destinatario_ids: Iterable[uuid.UUID]) -> set[uuid.UUID]:
    return set(
        PreferenciaDeAlerta.objects.filter(usuario_id__in=list(destinatario_ids), push=False).values_list(
            "usuario_id", flat=True
        )
    )


def _aparelhos_ativos(destinatario_ids: Iterable[uuid.UUID]) -> dict[uuid.UUID, list[AparelhoDePush]]:
    por_usuario: dict[uuid.UUID, list[AparelhoDePush]] = {}
    for aparelho in AparelhoDePush.objects.ativos().filter(usuario_id__in=list(destinatario_ids)):
        por_usuario.setdefault(aparelho.usuario_id, []).append(aparelho)
    return por_usuario


def _criar_envios_de_push(
    notificacao: Notificacao,
    aparelhos: list[AparelhoDePush],
    *,
    definicao: tipos.TipoDeNotificacao,
    push_desligado: bool,
) -> None:
    """Um envio por aparelho ativo, decidido agora: dispensado sem push ou sem provedor, senão pendente."""
    if not aparelhos:
        return
    if definicao.push is None:
        # Todo tipo do sistema tem o texto do push (um teste confere): faltar é erro de programação.
        raise ValueError(f"Tipo de notificação sem texto do push: {definicao.codigo!r}.")
    situacao: str
    motivo: str
    if push_desligado:
        situacao, motivo = SituacaoDoPush.DISPENSADO, MotivoDoPush.PUSH_DESLIGADO
    elif not provedor_de_push.configurado():
        situacao, motivo = SituacaoDoPush.DISPENSADO, MotivoDoPush.PROVEDOR_NAO_CONFIGURADO
    else:
        situacao, motivo = SituacaoDoPush.PENDENTE, ""
    agora = timezone.now()
    for aparelho in aparelhos:
        envio = EnvioDePush.objects.create(
            notificacao=notificacao, aparelho=aparelho, situacao=situacao, motivo=motivo, criado_em=agora
        )
        if situacao == SituacaoDoPush.PENDENTE:
            _agendar_push(envio.id)


def notificar(
    *,
    tipo: str,
    destinatarios: Iterable[uuid.UUID],
    titulo: str,
    texto: str,
    item_tipo: str,
    item_id: uuid.UUID,
    caminho: str,
    chave: str,
    destaques: Sequence[Destaque] = (),
) -> int:
    """Registra a notificação para cada destinatário ativo e agenda o e-mail para depois do commit.

    Chame dentro da transação do caso de uso: o registro entra nela, e o e-mail só sai se ela for confirmada.
    Chamar de novo com a mesma `chave` não cria outra notificação nem outro e-mail. Devolve quantas criou.
    `destaques` só repete o que o `texto` já diz: a caixa e o push não o mostram.
    """
    definicao = tipos.obter(tipo)
    ativos = acesso.ids_ativos(set(destinatarios))
    desligaram = _desligaram_email_informativo(ativos)
    sem_push = _desligaram_push(ativos)
    aparelhos = _aparelhos_ativos(ativos)

    criadas = 0
    for destinatario_id in sorted(ativos):
        enviar = deve_enviar_email(definicao.pede_acao, destinatario_id not in desligaram)
        notificacao, criada = Notificacao.objects.get_or_create(
            destinatario_id=destinatario_id,
            chave=chave,
            defaults={
                "tipo": tipo,
                "pede_acao": definicao.pede_acao,
                "titulo": titulo,
                "texto": texto,
                "item_tipo": item_tipo,
                "item_id": item_id,
                "caminho": caminho,
                "destaques": [asdict(destaque) for destaque in destaques],
                "email_situacao": SituacaoDoEmail.PENDENTE if enviar else SituacaoDoEmail.DISPENSADO,
            },
        )
        if not criada:
            continue
        criadas += 1
        if enviar:
            _agendar_email(notificacao.id)
        _criar_envios_de_push(
            notificacao,
            aparelhos.get(destinatario_id, []),
            definicao=definicao,
            push_desligado=destinatario_id in sem_push,
        )
    return criadas


def _agendar_push(envio_id: uuid.UUID) -> None:
    # Só o ID vai para a fila; o pedido ao provedor é montado na hora de enviar. O que a fila não aceitar, a
    # varredura repõe.
    fila.agendar(tasks.enviar_push, str(envio_id), reposta=True)


def _agendar_email(notificacao_id: uuid.UUID) -> None:
    # Só o ID vai para a fila; o e-mail é montado na hora de enviar. A varredura o repõe, como no push.
    fila.agendar(tasks.enviar_email, str(notificacao_id), reposta=True)
