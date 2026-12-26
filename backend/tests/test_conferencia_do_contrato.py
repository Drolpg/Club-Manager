"""A conferência das respostas contra o contrato, testada com um contrato pequeno de exemplo (CA-13)."""

import json
from typing import Any

import pytest

from tests.conferencia_do_contrato import Contrato

EXEMPLO: dict[str, Any] = {
    "openapi": "3.1.0",
    "paths": {
        "/api/v1/itens/": {
            "get": {
                "responses": {
                    "200": {
                        "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Pagina"}}}
                    }
                }
            },
        },
        "/api/v1/itens/{item_id}/": {
            "get": {
                "responses": {
                    "200": {
                        "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Item"}}}
                    },
                    "404": {
                        "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Erro"}}}
                    },
                }
            },
            "delete": {"responses": {"204": {"description": "Apagado"}}},
        },
        "/api/v1/itens/novos/": {
            "get": {"responses": {"200": {"content": {"application/json": {"schema": {"type": "array"}}}}}},
        },
        "/api/v1/itens/{item_id}/arquivo/": {
            "get": {
                "responses": {
                    "200": {
                        "content": {"application/pdf": {"schema": {"type": "string", "format": "binary"}}}
                    }
                }
            },
        },
    },
    "components": {
        "schemas": {
            "Item": {
                "type": "object",
                "required": ["id", "valor"],
                "properties": {"id": {"type": "string"}, "valor": {"type": "string"}},
            },
            "Pagina": {
                "type": "object",
                "required": ["itens"],
                "properties": {"itens": {"type": "array", "items": {"$ref": "#/components/schemas/Item"}}},
            },
            "Erro": {"type": "object", "required": ["error"]},
        }
    },
}

JSON = "application/json"


@pytest.fixture
def contrato() -> Contrato:
    return Contrato(EXEMPLO)


def _corpo(valor: Any) -> bytes:
    return json.dumps(valor).encode()


def test_resposta_conforme_passa(contrato: Contrato) -> None:
    corpo = _corpo({"itens": [{"id": "1", "valor": "10.00"}]})

    assert contrato.conferir("GET", "/api/v1/itens/", 200, JSON, corpo) is None


def test_campo_obrigatorio_faltando_falha_com_metodo_caminho_e_situacao(contrato: Contrato) -> None:
    erro = contrato.conferir("GET", "/api/v1/itens/abc/", 200, JSON, _corpo({"id": "abc"}))

    assert erro is not None
    assert "GET /api/v1/itens/abc/" in erro
    assert "200" in erro
    assert "valor" in erro


def test_tipo_errado_falha(contrato: Contrato) -> None:
    erro = contrato.conferir("GET", "/api/v1/itens/abc/", 200, JSON, _corpo({"id": "abc", "valor": 10}))

    assert erro is not None
    assert "valor" in erro


def test_situacao_nao_declarada_falha(contrato: Contrato) -> None:
    erro = contrato.conferir("GET", "/api/v1/itens/abc/", 409, JSON, _corpo({"error": {}}))

    assert erro == "GET /api/v1/itens/abc/ respondeu 409, que o contrato não declara"


def test_resposta_declarada_sem_corpo_passa(contrato: Contrato) -> None:
    assert contrato.conferir("DELETE", "/api/v1/itens/abc/", 204, "", b"") is None


def test_corpo_que_o_contrato_nao_declara_falha(contrato: Contrato) -> None:
    erro = contrato.conferir("DELETE", "/api/v1/itens/abc/", 204, JSON, _corpo({"x": 1}))

    assert erro is not None
    assert "corpo" in erro


def test_caminho_e_metodo_fora_do_contrato_sao_ignorados(contrato: Contrato) -> None:
    assert contrato.conferir("GET", "/api/v1/outra-coisa/", 200, JSON, _corpo([])) is None
    assert contrato.conferir("POST", "/api/v1/itens/", 405, JSON, _corpo({})) is None


def test_caminho_fixo_vence_o_caminho_com_parametro(contrato: Contrato) -> None:
    # `/itens/novos/` devolve uma lista; se casasse com `/itens/{item_id}/`, exigiria `id` e `valor`.
    assert contrato.conferir("GET", "/api/v1/itens/novos/", 200, JSON, _corpo([])) is None


def test_download_com_o_tipo_declarado_passa_e_com_outro_falha(contrato: Contrato) -> None:
    caminho = "/api/v1/itens/abc/arquivo/"

    assert contrato.conferir("GET", caminho, 200, "application/pdf", b"%PDF-1.4") is None
    erro = contrato.conferir("GET", caminho, 200, "image/png", b"\x89PNG")
    assert erro is not None
    assert "image/png" in erro


def test_resposta_em_fluxo_nao_tem_o_corpo_lido(contrato: Contrato) -> None:
    assert contrato.conferir("GET", "/api/v1/itens/abc/arquivo/", 200, "application/pdf", None) is None


def test_parametros_do_tipo_de_conteudo_sao_ignorados(contrato: Contrato) -> None:
    corpo = _corpo({"id": "abc", "valor": "1.00"})

    assert (
        contrato.conferir("GET", "/api/v1/itens/abc/", 200, "application/json; charset=utf-8", corpo) is None
    )
