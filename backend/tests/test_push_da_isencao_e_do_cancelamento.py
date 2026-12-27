"""O push da isenção e do cancelamento chega ao aparelho do devedor sem nome, valor nem descrição (RN-030).

Fica em `tests/` porque cruza `acesso`, `financeiro` e `notificacoes`.
"""

import uuid
from collections.abc import Iterator
from unittest import mock

import pytest
from django.test import override_settings
from rest_framework.test import APIClient

from financeiro.models import Cobranca
from financeiro.tests.apoio_lancamentos import Livro
from notificacoes.services import aparelhos
from notificacoes.tests.provedor_de_push_falso import ProvedorDePushFalso
from tests.apoio import SENHA, Usuario

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _push_na_hora() -> Iterator[None]:
    ProvedorDePushFalso.reiniciar()
    with (
        override_settings(PROVEDOR_DE_PUSH="notificacoes.tests.provedor_de_push_falso.ProvedorDePushFalso"),
        mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()),
    ):
        yield


def _com_aparelho(usuario: Usuario) -> None:
    resposta = APIClient().post(
        "/api/v1/acesso/app/sessao/",
        {
            "identificador": usuario.nome_de_usuario,
            "senha": SENHA,
            "aparelho": {"instalacao_id": str(uuid.uuid4()), "plataforma": "ANDROID", "modelo": "Pixel 8"},
        },
    )
    assert resposta.status_code == 200, resposta.content
    sessao_id = uuid.UUID(resposta.json()["sessao"]["id"])
    aparelhos.registrar(
        usuario_id=usuario.id, sessao_id=sessao_id, token_de_push=f"fcm:{sessao_id}", plataforma="ANDROID"
    )


@pytest.mark.parametrize("comando", ["isentar", "cancelar"])
def test_o_celular_recebe_um_push_so_com_o_texto_fixo(comando: str) -> None:
    livro = Livro()
    cobranca: Cobranca = livro.cobranca("1234.50")
    _com_aparelho(livro.devedor)

    getattr(livro, comando)(cobranca)

    [pedido] = ProvedorDePushFalso.pedidos
    assert (pedido.titulo, pedido.texto) == (
        "Novidade no financeiro",
        "Há uma novidade para você no financeiro. Abra o app para ver.",
    )
    assert (pedido.pede_acao, pedido.canal) == (False, "informativos")
