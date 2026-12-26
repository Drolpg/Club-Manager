"""Encerrar uma sessão do aplicativo desativa só o aparelho de push dela, pelo usuário ou pelo admin.

Fica em `tests/` porque cruza `acesso` e `notificacoes` (RF-151, RF-152, RF-161, RN-029; ADR-024).
"""

import uuid
from collections.abc import Callable

import pytest
from django.utils import timezone

from acesso.models import ModoDeEntrada, Plataforma
from acesso.services import sessao_do_aplicativo as sessoes
from notificacoes.models import AparelhoDePush, MotivoDaDesativacao
from notificacoes.services import aparelhos
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db


def _sessao_com_aparelho(usuario: Usuario) -> uuid.UUID:
    sessao, _ = sessoes.abrir(
        usuario=usuario,
        instalacao_id=uuid.uuid4(),
        plataforma=Plataforma.ANDROID,
        modelo="Pixel 8",
        modo=ModoDeEntrada.SENHA,
        agora=timezone.now(),
    )
    aparelhos.registrar(
        usuario_id=usuario.id, sessao_id=sessao.id, token_de_push=f"fcm:{sessao.id}", plataforma="ANDROID"
    )
    return sessao.id


def _pelo_usuario(usuario: Usuario, admin: Usuario, sessao_id: uuid.UUID) -> None:
    sessoes.encerrar_minha(ator=usuario, sessao_id=sessao_id)


def _pelo_admin(usuario: Usuario, admin: Usuario, sessao_id: uuid.UUID) -> None:
    sessoes.encerrar_do_usuario(ator=admin, usuario_id=usuario.id, sessao_id=sessao_id)


@pytest.mark.parametrize("encerrar", [_pelo_usuario, _pelo_admin])
def test_encerrar_uma_sessao_desativa_so_o_aparelho_dela(
    diretor: Usuario, admin: Usuario, encerrar: Callable[[Usuario, Usuario, uuid.UUID], None]
) -> None:
    perdida = _sessao_com_aparelho(diretor)
    outra = _sessao_com_aparelho(diretor)

    encerrar(diretor, admin, perdida)

    encerrado = AparelhoDePush.objects.get(sessao_id=perdida)
    assert encerrado.desativado_em is not None
    assert encerrado.token_de_push == ""
    assert encerrado.motivo_da_desativacao == MotivoDaDesativacao.SESSAO_ENCERRADA
    mantido = AparelhoDePush.objects.ativos().get()
    assert (mantido.sessao_id, mantido.token_de_push) == (outra, f"fcm:{outra}")
