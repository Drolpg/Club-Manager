"""A busca e o filtro de situação da lista de usuários (RF-172), só do admin."""

from typing import Any

import pytest
from rest_framework.test import APIClient

from acesso.models import Situacao, Usuario
from acesso.tests.conftest import criar_diretor

pytestmark = pytest.mark.django_db

URL = "/api/v1/acesso/usuarios/"


@pytest.fixture
def pessoas(admin: Usuario) -> None:
    for nome_de_usuario, nome, situacao in (
        ("bia", "Bia Conceição", Situacao.ATIVO),
        ("caio_x", "Caio Lima", Situacao.INATIVO),
        ("dani", "Dani da Conceicao", Situacao.AGUARDANDO_VERIFICACAO),
    ):
        usuario = criar_diretor(nome_de_usuario, situacao)
        Usuario.objects.filter(pk=usuario.pk).update(nome=nome, telefone="11912345678")


def _achados(client: APIClient, **parametros: Any) -> list[str]:
    resposta = client.get(URL, parametros)
    assert resposta.status_code == 200, resposta.content
    return [u["nome_de_usuario"] for u in resposta.json()]


def test_acha_por_nome_usuario_e_email(pessoas: None, client_admin: APIClient) -> None:
    assert _achados(client_admin, busca="conceicao") == ["bia", "dani"]
    assert _achados(client_admin, busca="CAIO_") == ["caio_x"]
    assert _achados(client_admin, busca="dani@exemplo") == ["dani"]
    assert _achados(client_admin, busca="a_a") == []
    assert _achados(client_admin, busca="%%") == []


def test_a_situacao_soma_se_a_busca(pessoas: None, client_admin: APIClient) -> None:
    assert _achados(client_admin, situacao="ATIVO") == ["ana.admin", "bia"]
    assert _achados(client_admin, situacao="INATIVO") == ["caio_x"]
    assert _achados(client_admin, situacao="AGUARDANDO_VERIFICACAO", busca="conceição") == ["dani"]
    assert _achados(client_admin, situacao="INATIVO", busca="conceição") == []


def test_situacao_que_nao_existe_e_entrada_invalida(client_admin: APIClient) -> None:
    resposta = client_admin.get(URL, {"situacao": "OUTRA"})

    assert resposta.status_code == 400
    assert resposta.json()["error"]["code"] == "VALIDATION_ERROR"
    assert set(resposta.json()["error"]["details"]) == {"situacao"}


def test_o_telefone_nao_e_buscado(pessoas: None, client_admin: APIClient) -> None:
    """A lista não mostra o telefone: achar por ele o revelaria."""
    assert _achados(client_admin, busca="11912345678") == []
