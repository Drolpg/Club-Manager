"""Registro e desativação do aparelho de push (RF-157, RF-161; RN-029; ADR-024).

O aparelho é ligado à sessão do aplicativo que o registrou. O mesmo token de push nunca fica ativo em dois
registros, e uma sessão tem no máximo um aparelho ativo: o banco garante as duas regras, e o serviço desativa
o registro anterior antes de criar o novo. Nada aqui é auditado: a sessão do aplicativo já é.
"""

import uuid
from datetime import datetime

from django.db import IntegrityError, transaction
from django.utils import timezone

from notificacoes.models import AparelhoDePush, MotivoDaDesativacao


def _registrar_uma_vez(
    *, usuario_id: uuid.UUID, sessao_id: uuid.UUID, token_de_push: str, plataforma: str, agora: datetime
) -> None:
    ativos = AparelhoDePush.objects.ativos()
    if ativos.filter(sessao_id=sessao_id, token_de_push=token_de_push).exists():
        return
    ativos.filter(token_de_push=token_de_push).desativar(
        agora=agora, motivo=MotivoDaDesativacao.TOKEN_EM_OUTRO_REGISTRO
    )
    ativos.filter(sessao_id=sessao_id).desativar(agora=agora, motivo=MotivoDaDesativacao.TOKEN_SUBSTITUIDO)
    AparelhoDePush.objects.create(
        usuario_id=usuario_id,
        sessao_id=sessao_id,
        token_de_push=token_de_push,
        plataforma=plataforma,
        registrado_em=agora,
    )


@transaction.atomic
def registrar(
    *,
    usuario_id: uuid.UUID,
    sessao_id: uuid.UUID,
    token_de_push: str,
    plataforma: str,
    agora: datetime | None = None,
) -> None:
    """Registra o token de push da sessão. Registrar de novo o mesmo token na mesma sessão não muda nada.

    Dois registros ao mesmo tempo com o mesmo token batem no índice do banco; o segundo tenta mais uma vez, e
    aí já encontra o primeiro para desativar.
    """
    momento = agora or timezone.now()

    def registrar_uma_vez() -> None:
        _registrar_uma_vez(
            usuario_id=usuario_id,
            sessao_id=sessao_id,
            token_de_push=token_de_push,
            plataforma=plataforma,
            agora=momento,
        )

    try:
        with transaction.atomic():
            registrar_uma_vez()
    except IntegrityError:
        registrar_uma_vez()


def desativar_da_sessao(sessao_id: uuid.UUID, *, agora: datetime) -> int:
    """Desativa o aparelho de push da sessão encerrada. Só isso: sem provedor e sem outro evento."""
    return (
        AparelhoDePush.objects.ativos()
        .filter(sessao_id=sessao_id)
        .desativar(agora=agora, motivo=MotivoDaDesativacao.SESSAO_ENCERRADA)
    )
