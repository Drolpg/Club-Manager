"""A auditoria da edição da chave Pix diz quais dados mudaram, só pelos nomes (RF-026, RNF-13).

Os valores nunca entram: a chave pode ser telefone, e-mail ou documento.
"""

import json
from typing import Any

import pytest
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db

CHAVES_PIX = "/api/v1/financeiro/chaves-pix/"

CHAVE_EMAIL = {
    "tipo": "EMAIL",
    "chave": "tesouraria@clube.example",
    "nome_recebedor": "Clube Exemplo",
    "cidade": "Campinas",
}
CHAVE_TELEFONE = {**CHAVE_EMAIL, "tipo": "TELEFONE", "chave": "+5511987654321"}
CHAVE_ALEATORIA = {**CHAVE_EMAIL, "tipo": "ALEATORIA", "chave": "7f9c2ba4-e88f-41d1-9b1a-3f6d2c8a5e10"}


def _cadastrar(client: APIClient, dados: dict[str, str]) -> str:
    resposta = client.post(CHAVES_PIX, {**dados, "padrao": False}, format="json")
    assert resposta.status_code == 201, resposta.content
    return str(resposta.json()["id"])


def _editar(client: APIClient, chave_id: str, dados: dict[str, str]) -> None:
    resposta = client.post(f"{CHAVES_PIX}{chave_id}/editar/", dados, format="json")
    assert resposta.status_code == 200, resposta.content


def _historico(client: APIClient, chave_id: str) -> list[dict[str, Any]]:
    resposta = client.get(f"{CHAVES_PIX}{chave_id}/historico/")
    assert resposta.status_code == 200, resposta.content
    registros: list[dict[str, Any]] = resposta.json()
    return registros


def _dados_da_edicao(client: APIClient, antes: dict[str, str], depois: dict[str, str]) -> dict[str, Any]:
    chave_id = _cadastrar(client, antes)
    _editar(client, chave_id, depois)
    (edicao,) = [r for r in _historico(client, chave_id) if r["acao"] == "CHAVE_PIX_EDITADA"]
    dados: dict[str, Any] = edicao["dados"]
    return dados


@pytest.mark.parametrize(
    ("campo", "valor"),
    [
        ("chave", "financeiro@clube.example"),
        ("nome_recebedor", "Associação Exemplo"),
        ("cidade", "Santos"),
    ],
)
def test_um_campo_mudado(client_admin: APIClient, campo: str, valor: str) -> None:
    dados = _dados_da_edicao(client_admin, CHAVE_EMAIL, {**CHAVE_EMAIL, campo: valor})

    assert dados == {"tipo": "EMAIL", "padrao": False, "ativa": True, "campos_alterados": [campo]}


def test_o_tipo_muda_junto_com_a_chave(client_admin: APIClient) -> None:
    dados = _dados_da_edicao(client_admin, CHAVE_EMAIL, CHAVE_ALEATORIA)

    assert dados["campos_alterados"] == ["chave", "tipo"]
    assert dados["tipo"] == "ALEATORIA"


def test_todos_os_campos_mudados(client_admin: APIClient) -> None:
    depois = {**CHAVE_TELEFONE, "nome_recebedor": "Associação Exemplo", "cidade": "Santos"}

    dados = _dados_da_edicao(client_admin, CHAVE_EMAIL, depois)

    assert dados["campos_alterados"] == ["chave", "tipo", "nome_recebedor", "cidade"]


def test_edicao_que_nao_muda_nada_registra_a_lista_vazia(client_admin: APIClient) -> None:
    dados = _dados_da_edicao(client_admin, CHAVE_EMAIL, CHAVE_EMAIL)

    assert dados["campos_alterados"] == []


@pytest.mark.parametrize(
    ("guardado", "digitado"),
    [
        (CHAVE_EMAIL, {"chave": "  Tesouraria@CLUBE.example "}),
        (CHAVE_EMAIL, {"nome_recebedor": " Clube Exemplo ", "cidade": "Campinas  "}),
        (CHAVE_TELEFONE, {"chave": "(11) 98765-4321"}),
        (CHAVE_ALEATORIA, {"chave": "7F9C2BA4-E88F-41D1-9B1A-3F6D2C8A5E10"}),
    ],
)
def test_outra_forma_de_digitar_o_mesmo_dado_nao_e_mudanca(
    client_admin: APIClient, guardado: dict[str, str], digitado: dict[str, str]
) -> None:
    dados = _dados_da_edicao(client_admin, guardado, {**guardado, **digitado})

    assert dados["campos_alterados"] == []


def test_maiusculas_no_recebedor_e_mudanca(client_admin: APIClient) -> None:
    # O nome e a cidade são guardados como digitados, sem as bordas: só a chave é normalizada.
    dados = _dados_da_edicao(client_admin, CHAVE_EMAIL, {**CHAVE_EMAIL, "nome_recebedor": "CLUBE EXEMPLO"})

    assert dados["campos_alterados"] == ["nome_recebedor"]


@pytest.mark.parametrize("antes", [CHAVE_EMAIL, CHAVE_TELEFONE, CHAVE_ALEATORIA])
def test_nenhum_valor_aparece_no_registro(client_admin: APIClient, antes: dict[str, str]) -> None:
    depois = {
        "tipo": "EMAIL",
        "chave": "outra.conta@clube.example",
        "nome_recebedor": "Associação Exemplo",
        "cidade": "Santos",
    }
    chave_id = _cadastrar(client_admin, antes)
    _editar(client_admin, chave_id, depois)

    registrado = json.dumps([r["dados"] for r in _historico(client_admin, chave_id)], ensure_ascii=False)

    valores = [v for dados in (antes, depois) for campo, v in dados.items() if campo != "tipo"]
    assert not [valor for valor in valores if valor.lower() in registrado.lower()]
    # Nem mascarado: nenhum pedaço da chave antiga ou da nova.
    for chave in (antes["chave"], depois["chave"]):
        assert chave[:6].lower() not in registrado.lower()
        assert chave[-6:].lower() not in registrado.lower()


def test_as_outras_acoes_da_chave_nao_mudam_o_registro(client_admin: APIClient) -> None:
    chave_id = _cadastrar(client_admin, CHAVE_EMAIL)
    for acao in ("marcar-padrao", "desativar", "reativar"):
        resposta = client_admin.post(f"{CHAVES_PIX}{chave_id}/{acao}/", {}, format="json")
        assert resposta.status_code == 200, resposta.content

    registros = _historico(client_admin, chave_id)

    assert [set(r["dados"]) for r in registros] == [{"tipo", "padrao", "ativa"}] * 4
