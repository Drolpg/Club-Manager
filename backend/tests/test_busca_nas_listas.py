"""O que vale igual para a busca de toda lista (RF-172): o tamanho, a permissão, o erro e o log."""

import runpy
from pathlib import Path
from typing import Any

import pytest
from django.conf import settings
from rest_framework.test import APIClient

from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

V1 = "/api/v1/"
LISTAS = (
    "aprovacoes/solicitacoes/",
    "financeiro/lancamentos/",
    "financeiro/cobrancas/",
    "financeiro/saidas/",
    "financeiro/entradas/",
    "eventos/",
    "comunicacao/comunicados/",
    "acesso/usuarios/",
)


def _erro(resposta: Any) -> tuple[int, str]:
    return resposta.status_code, resposta.json()["error"]["code"]


@pytest.mark.parametrize("lista", LISTAS)
def test_busca_fora_do_tamanho_e_entrada_invalida(client_admin: APIClient, lista: str) -> None:
    for busca in ("a", "   ", "  a  ", "a" * 101, "a\x00b"):
        resposta = client_admin.get(V1 + lista, {"busca": busca})

        assert _erro(resposta) == (400, "VALIDATION_ERROR"), busca
        assert set(resposta.json()["error"]["details"]) == {"busca"}


@pytest.mark.parametrize("lista", LISTAS)
def test_busca_dentro_do_tamanho_e_aceita(client_admin: APIClient, lista: str) -> None:
    """O tamanho conta sem os espaços das pontas."""
    for busca in ("ab", "a" * 100, " " * 60 + "ab" + " " * 60):
        resposta = client_admin.get(V1 + lista, {"busca": busca})

        assert resposta.status_code == 200, resposta.content


@pytest.mark.parametrize("lista", LISTAS)
def test_busca_vazia_e_o_mesmo_que_sem_busca(client_admin: APIClient, lista: str) -> None:
    """Como todo filtro opcional: o campo de busca apagado pode ser mandado sem valor."""
    vazia = client_admin.get(V1 + lista, {"busca": ""})

    assert vazia.status_code == 200, vazia.content
    assert vazia.json() == client_admin.get(V1 + lista).json()


@pytest.mark.parametrize("lista", LISTAS)
def test_quem_nao_ve_a_lista_recebe_a_mesma_recusa_com_qualquer_busca(
    diretor: Usuario, client_diretor: APIClient, lista: str
) -> None:
    """Sem cargo, a recusa vem antes de ler a busca: nada muda se ela acha, não acha ou é inválida."""
    recusas = [
        client_diretor.get(V1 + lista, parametros).json()
        for parametros in ({}, {"busca": diretor.nome}, {"busca": "não existe"}, {"busca": "x"})
    ]

    assert recusas[0]["error"]["code"] == "PERMISSION_DENIED"
    assert all(recusa == recusas[0] for recusa in recusas)
    assert _erro(APIClient().get(V1 + lista, {"busca": "ab"})) == (401, "NOT_AUTHENTICATED")


def test_diretor_com_cargo_nao_busca_usuarios(diretor: Usuario) -> None:
    apoio.dar_cargo(diretor)

    resposta = apoio.cliente_de(diretor).get(f"{V1}acesso/usuarios/", {"busca": "exemplo.com"})

    assert _erro(resposta) == (403, "PERMISSION_DENIED")
    assert "exemplo.com" not in resposta.content.decode()


def test_o_log_de_acesso_nao_leva_a_consulta_nem_a_pagina_de_origem() -> None:
    """O gunicorn lê este arquivo sozinho, da pasta de onde sobe. O formato padrão grava a URL inteira."""
    configuracao = runpy.run_path(str(Path(settings.BASE_DIR) / "gunicorn.conf.py"))
    atomos = {
        "h": "10.0.0.1",
        "l": "-",
        "u": "-",
        "t": "[24/Dec/2026:10:00:00 -0300]",
        "m": "GET",
        "U": "/api/v1/acesso/usuarios/",
        "H": "HTTP/1.1",
        "s": "200",
        "B": 10,
        "b": "10",
        "M": 12,
        "a": "okhttp",
        "q": "busca=segredo",
        "r": "GET /api/v1/acesso/usuarios/?busca=segredo HTTP/1.1",
        "f": "https://clube.exemplo/usuarios?busca=segredo",
    }

    linha = configuracao["access_log_format"] % atomos

    # Os campos e a ordem são os do formato padrão, para quem já lê esse log; a página de origem vira "-".
    assert linha == (
        "10.0.0.1 - - [24/Dec/2026:10:00:00 -0300] "
        '"GET /api/v1/acesso/usuarios/ HTTP/1.1" 200 10 "-" "okhttp"'
    )


def test_a_busca_nao_vai_para_o_log_do_sistema(
    client_admin: APIClient, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level("INFO"):
        recusada = client_admin.get(f"{V1}acesso/usuarios/", {"busca": "segredo" * 20})
        client_admin.get(f"{V1}acesso/usuarios/", {"busca": "segredo"})

    assert recusada.status_code == 400
    assert "/api/v1/acesso/usuarios/" in caplog.text
    assert "segredo" not in caplog.text
