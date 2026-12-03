"""O conteúdo do contrato OpenAPI da API (feature `platform/contrato-da-api`, CA-04 a CA-10).

O contrato é gerado em memória, uma vez por módulo, como o comando do `poe` o gera.
"""

import json
import re
from typing import Any

import pytest
from drf_spectacular.drainage import GENERATOR_STATS, reset_generator_stats
from drf_spectacular.generators import SchemaGenerator
from drf_spectacular.renderers import OpenApiJsonRenderer

METODOS = ("get", "post", "put", "patch", "delete")
V1 = "/api/v1"

# Rotas que qualquer pessoa chama, sem sessão nem token (CA-05).
ABERTAS = {
    ("get", "/health/"),
    ("get", "/acesso/sessao/"),
    ("post", "/acesso/sessao/"),
    ("post", "/acesso/sessao/google/"),
    ("get", "/acesso/configuracao/"),
    ("post", "/acesso/convites/consultar/"),
    ("post", "/acesso/cadastros/"),
    ("post", "/acesso/cadastros/google/"),
    ("post", "/acesso/verificacoes/"),
    ("post", "/acesso/verificacoes/reenviar/"),
    ("post", "/acesso/senhas/recuperar/"),
    ("post", "/acesso/senhas/redefinir/"),
    ("post", "/acesso/app/sessao/"),
    ("post", "/acesso/app/sessao/google/"),
    ("post", "/acesso/app/convites/consultar/"),
    ("post", "/acesso/app/cadastros/"),
    ("post", "/acesso/app/cadastros/google/"),
    ("post", "/acesso/app/verificacoes/"),
    ("post", "/acesso/app/verificacoes/reenviar/"),
    ("post", "/acesso/app/senhas/recuperar/"),
    ("post", "/acesso/app/senhas/redefinir/"),
    ("get", "/marca/"),
    ("get", "/marca/ativos/{ativo_id}/"),
}

# Exceção: a sessão atual do app aceita só o token (técnica da sessão do aplicativo, D8).
SO_COM_TOKEN = {("get", "/acesso/app/sessao/"), ("delete", "/acesso/app/sessao/")}

TOKEN_OU_SESSAO: list[dict[str, list[str]]] = [{"token": []}, {"sessao": []}]


@pytest.fixture(scope="module")
def contrato() -> dict[str, Any]:
    # O gerador do drf-spectacular não tem tipo.
    schema = SchemaGenerator().get_schema(request=None, public=True)  # type: ignore[no-untyped-call]
    resultado: dict[str, Any] = json.loads(OpenApiJsonRenderer().render(schema, renderer_context={}))
    return resultado


def _operacoes(contrato: dict[str, Any]) -> list[tuple[str, str, dict[str, Any]]]:
    return [
        (metodo, caminho.removeprefix(V1), operacao)
        for caminho, item in contrato["paths"].items()
        for metodo, operacao in item.items()
        if metodo in METODOS
    ]


def test_o_contrato_declara_a_sessao_do_site_e_o_token_do_app(contrato: dict[str, Any]) -> None:
    esquemas = contrato["components"]["securitySchemes"]

    assert esquemas["sessao"]["type"] == "apiKey"
    assert esquemas["sessao"]["in"] == "cookie"
    assert esquemas["sessao"]["name"] == "sessionid"
    assert "X-CSRFToken" in esquemas["sessao"]["description"]
    assert esquemas["token"]["type"] == "http"
    assert esquemas["token"]["scheme"] == "bearer"
    assert "token" in esquemas["token"]["description"]


def test_ca05_as_rotas_abertas_nao_exigem_credencial(contrato: dict[str, Any]) -> None:
    operacoes = {(m, c): op for m, c, op in _operacoes(contrato)}

    assert set(operacoes) >= ABERTAS
    for chave in ABERTAS:
        seguranca = operacoes[chave].get("security", [])
        # Sem `security`, ou com a alternativa vazia `{}`: ninguém precisa de credencial.
        assert seguranca == [] or {} in seguranca, chave


def test_ca05_toda_rota_logada_aceita_o_token_ou_a_sessao(contrato: dict[str, Any]) -> None:
    for metodo, caminho, operacao in _operacoes(contrato):
        if (metodo, caminho) in ABERTAS | SO_COM_TOKEN:
            continue
        assert operacao.get("security") == TOKEN_OU_SESSAO, (metodo, caminho)


def test_ca05_a_sessao_atual_do_app_aceita_so_o_token(contrato: dict[str, Any]) -> None:
    operacoes = {(m, c): op for m, c, op in _operacoes(contrato)}

    for chave in SO_COM_TOKEN:
        assert operacoes[chave].get("security") == [{"token": []}], chave


# OpenAPI 3.1, entrada separada e nomes únicos (CA-04, CA-07).


def test_o_contrato_e_openapi_3_1(contrato: dict[str, Any]) -> None:
    assert contrato["openapi"] == "3.1.0"


def _refs(no: Any) -> list[str]:
    if isinstance(no, dict):
        proprias = [no["$ref"]] if isinstance(no.get("$ref"), str) else []
        return proprias + [ref for valor in no.values() for ref in _refs(valor)]
    if isinstance(no, list):
        return [ref for valor in no for ref in _refs(valor)]
    return []


def test_toda_entrada_usa_um_componente_proprio_de_entrada(contrato: dict[str, Any]) -> None:
    entradas = {
        ref.rsplit("/", 1)[1]
        for _, _, operacao in _operacoes(contrato)
        for ref in _refs(operacao.get("requestBody", {}))
    }

    assert entradas
    assert {nome for nome in entradas if not nome.endswith("Request")} == set()


def test_ca07_nenhum_operation_id_se_repete(contrato: dict[str, Any]) -> None:
    ids = [operacao["operationId"] for _, _, operacao in _operacoes(contrato)]

    repetidos = sorted({i for i in ids if ids.count(i) > 1})
    # O gerador desempata uma colisão com sufixo numérico (`_2`): isso também é colisão.
    desempatados = sorted(i for i in ids if re.search(r"_\d+$", i))
    assert repetidos == []
    assert desempatados == []


def test_ca07_nenhum_componente_tem_nome_gerado_por_numero(contrato: dict[str, Any]) -> None:
    com_numero = sorted(nome for nome in contrato["components"]["schemas"] if any(c.isdigit() for c in nome))

    assert com_numero == []


def test_ca04_o_gerador_termina_sem_nenhum_aviso_nem_erro() -> None:
    reset_generator_stats()

    SchemaGenerator().get_schema(request=None, public=True)  # type: ignore[no-untyped-call]

    assert not GENERATOR_STATS, "o gerador do contrato deu avisos; rode o comando do contrato para vê-los"
