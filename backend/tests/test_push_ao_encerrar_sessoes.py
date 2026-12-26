"""Toda forma de encerrar a sessão do aplicativo desativa o aparelho de push dela, na mesma operação.

Fica em `tests/` porque cruza `acesso` e `notificacoes`: o encerramento é de `acesso`, e o aparelho, de
`notificacoes`, ligados pelo evento `SessaoDoAplicativoEncerrada` (RF-161, RN-029; ADR-003, ADR-024).
"""

import uuid
from collections.abc import Callable
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from acesso.services import senha, usuarios
from acesso.services import sessao_do_aplicativo as sessoes
from acesso.services.senha import gerar_token_de_recuperacao
from notificacoes.models import AparelhoDePush, MotivoDaDesativacao
from notificacoes.services import aparelhos
from tests.apoio import SENHA, Usuario

pytestmark = pytest.mark.django_db

ENTRAR_NO_APP = "/api/v1/acesso/app/sessao/"


def _entrar_no_app(usuario: Usuario, instalacao_id: uuid.UUID | None = None) -> tuple[APIClient, uuid.UUID]:
    resposta = APIClient().post(
        ENTRAR_NO_APP,
        {
            "identificador": usuario.nome_de_usuario,
            "senha": SENHA,
            "aparelho": {
                "instalacao_id": str(instalacao_id or uuid.uuid4()),
                "plataforma": "ANDROID",
                "modelo": "Pixel 8",
            },
        },
    )
    assert resposta.status_code == 200, resposta.content
    cliente = APIClient()
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {resposta.json()['token_de_acesso']}")
    return cliente, uuid.UUID(resposta.json()["sessao"]["id"])


def _com_aparelho(usuario: Usuario, instalacao_id: uuid.UUID | None = None) -> tuple[APIClient, uuid.UUID]:
    cliente, sessao_id = _entrar_no_app(usuario, instalacao_id)
    aparelhos.registrar(
        usuario_id=usuario.id, sessao_id=sessao_id, token_de_push=f"fcm:{sessao_id}", plataforma="ANDROID"
    )
    return cliente, sessao_id


def _sair(cliente: APIClient, usuario: Usuario, admin: Usuario) -> None:
    assert cliente.delete(ENTRAR_NO_APP).status_code == 204


def _encerrar_pelo_usuario(cliente: APIClient, usuario: Usuario, admin: Usuario) -> None:
    sessoes.encerrar_todas_as_minhas(ator=usuario)


def _encerrar_pelo_admin(cliente: APIClient, usuario: Usuario, admin: Usuario) -> None:
    sessoes.encerrar_todas_do_usuario(ator=admin, usuario_id=usuario.id)


def _redefinir_a_senha(cliente: APIClient, usuario: Usuario, admin: Usuario) -> None:
    senha.redefinir(token=gerar_token_de_recuperacao(usuario), senha="outra-senha-bem-longa-e-nova")


def _desativar(cliente: APIClient, usuario: Usuario, admin: Usuario) -> None:
    usuarios.desativar(ator=admin, usuario_id=usuario.id)


def _vencer_pelo_prazo(cliente: APIClient, usuario: Usuario, admin: Usuario) -> None:
    sessoes.encerrar_vencidas(agora=timezone.now() + timedelta(days=31))


@pytest.mark.parametrize(
    "encerrar",
    [_sair, _encerrar_pelo_usuario, _encerrar_pelo_admin, _redefinir_a_senha, _desativar, _vencer_pelo_prazo],
)
def test_ca06_encerrar_a_sessao_desativa_o_aparelho_de_push_dela(
    diretor: Usuario, admin: Usuario, encerrar: Callable[[APIClient, Usuario, Usuario], None]
) -> None:
    cliente, sessao_id = _com_aparelho(diretor)
    _, outra_sessao = _com_aparelho(admin)

    encerrar(cliente, diretor, admin)

    aparelho = AparelhoDePush.objects.get(sessao_id=sessao_id)
    assert (aparelho.desativado_em is not None, aparelho.token_de_push, aparelho.motivo_da_desativacao) == (
        True,
        "",
        MotivoDaDesativacao.SESSAO_ENCERRADA,
    )
    if encerrar is not _vencer_pelo_prazo:  # pelo prazo, a sessão do admin também vence
        assert AparelhoDePush.objects.get(sessao_id=outra_sessao).desativado_em is None


def test_ca06_novo_login_na_mesma_instalacao_desativa_o_aparelho_anterior(
    diretor: Usuario, admin: Usuario
) -> None:
    instalacao_id = uuid.uuid4()
    _, sessao_anterior = _com_aparelho(diretor, instalacao_id)

    _entrar_no_app(admin, instalacao_id)

    anterior = AparelhoDePush.objects.get(sessao_id=sessao_anterior)
    assert anterior.motivo_da_desativacao == MotivoDaDesativacao.SESSAO_ENCERRADA


def test_ca06_passar_do_limite_de_sessoes_desativa_o_aparelho_da_sessao_mais_antiga(diretor: Usuario) -> None:
    _, mais_antiga = _com_aparelho(diretor)
    for _ in range(5):
        _entrar_no_app(diretor)

    assert AparelhoDePush.objects.get(sessao_id=mais_antiga).motivo_da_desativacao == (
        MotivoDaDesativacao.SESSAO_ENCERRADA
    )
