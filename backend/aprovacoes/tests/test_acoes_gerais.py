"""Ações gerais do usuário em aprovações (ADR-026; RNF-16, RF-122).

A rota diz ao app se o usuário vê as solicitações, com a mesma leitura de gestão das rotas do motor. Quem não
vê recebe a lista vazia, e não `403`; os comandos continuam conferidos na rota e no serviço.
"""

import uuid
from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from aprovacoes.domain.decisores import acoes_gerais
from aprovacoes.tests.conftest import com_cargo
from tests import apoio
from tests.apoio import SENHA, Usuario

pytestmark = pytest.mark.django_db

ACOES = "/api/v1/aprovacoes/acoes/"
FILA = "/api/v1/aprovacoes/fila/"
VER = ["ver_solicitacoes"]


def _acoes(client: APIClient) -> Any:
    resposta = client.get(ACOES)
    assert resposta.status_code == 200, resposta.content
    return resposta.json()


def _cliente_do_app(usuario: Usuario) -> APIClient:
    resposta = APIClient().post(
        "/api/v1/acesso/app/sessao/",
        {
            "identificador": usuario.nome_de_usuario,
            "senha": SENHA,
            "aparelho": {"instalacao_id": str(uuid.uuid4()), "plataforma": "ANDROID", "modelo": "Pixel 8"},
        },
    )
    assert resposta.status_code == 200, resposta.content
    cliente = APIClient()
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {resposta.json()['token_de_acesso']}")
    return cliente


def test_a_funcao_pura_segue_a_leitura_de_gestao() -> None:
    assert acoes_gerais(True) == ("ver_solicitacoes",)
    assert acoes_gerais(False) == ()


def test_admin_ativo_ve_as_solicitacoes(client_admin: APIClient) -> None:
    assert _acoes(client_admin) == {"acoes": [*VER, "gerenciar_motivos"]}


def test_usuario_com_cargo_ve_as_solicitacoes() -> None:
    assert _acoes(apoio.cliente_de(com_cargo("caio"))) == {"acoes": VER}


def test_usuario_sem_cargo_recebe_a_lista_vazia_e_nao_403(client_diretor: APIClient) -> None:
    assert _acoes(client_diretor) == {"acoes": []}


def test_quem_perde_o_cargo_passa_a_receber_a_lista_vazia(client_admin: APIClient) -> None:
    usuario = com_cargo("caio")
    client = apoio.cliente_de(usuario)
    assert _acoes(client) == {"acoes": VER}

    retirada = client_admin.put(
        f"/api/v1/permissoes/usuarios/{usuario.id}/classificacao/",
        {"cargo_id": None, "setor_ids": []},
        format="json",
    )
    assert retirada.status_code == 200, retirada.content

    assert _acoes(client) == {"acoes": []}


def test_sem_autenticacao_e_401_com_o_envelope(client: APIClient) -> None:
    resposta = client.get(ACOES)

    assert resposta.status_code == 401
    assert resposta.json()["error"]["code"] == "NOT_AUTHENTICATED"


def test_pelo_token_do_app_a_resposta_e_a_mesma(diretor: Usuario) -> None:
    com_cargo_ = com_cargo("caio")

    assert _acoes(_cliente_do_app(com_cargo_)) == {"acoes": VER}
    assert _acoes(_cliente_do_app(diretor)) == {"acoes": []}


def test_ver_as_solicitacoes_segue_a_mesma_regra_da_fila(admin: Usuario, diretor: Usuario) -> None:
    usuarios = [admin, diretor, com_cargo("caio")]
    for usuario in usuarios:
        client = apoio.cliente_de(usuario)
        ve = "ver_solicitacoes" in _acoes(client)["acoes"]
        fila = client.get(FILA).status_code

        assert fila == (200 if ve else 403), (usuario.nome_de_usuario, fila)


def test_a_consulta_nao_registra_auditoria(client_admin: APIClient) -> None:
    # A sessão do site pode ser regravada a cada pedido; o que não pode haver é registro de auditoria.
    with CaptureQueriesContext(connection) as consultas:
        assert client_admin.get(ACOES).status_code == 200

    auditadas = [
        consulta["sql"]
        for consulta in consultas.captured_queries
        if consulta["sql"].lstrip().upper().startswith("INSERT") and "auditoria" in consulta["sql"]
    ]
    assert auditadas == []
