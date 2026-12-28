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
    ("post", "/acesso/trocas-de-email/consultar/"),
    ("post", "/acesso/trocas-de-email/confirmar/"),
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
    ("get", "/aplicativo/assetlinks/"),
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


# Envelope de erro e tipos (CA-06, CA-08 a CA-10).

ERRO = {"$ref": "#/components/schemas/Erro"}
ESCRITA = {"post", "put", "patch", "delete"}

# O único `number` do contrato: a razão de contraste da marca, que não é dinheiro (CA-08).
NUMEROS_PERMITIDOS = {"components.schemas.AvisoDeContraste.properties.contraste"}

# O único `_id` que não é UUID: o client id do Google, um texto do próprio Google.
IDS_QUE_NAO_SAO_UUID = {("Configuracao", "google_client_id")}


def _componente(contrato: dict[str, Any], ref: str) -> dict[str, Any]:
    componente: dict[str, Any] = contrato["components"]["schemas"][ref.rsplit("/", 1)[1]]
    return componente


def _logada(operacao: dict[str, Any]) -> bool:
    seguranca = operacao.get("security", [])
    return bool(seguranca) and {} not in seguranca


def test_ca06_o_envelope_de_erro_e_um_componente(contrato: dict[str, Any]) -> None:
    erro = contrato["components"]["schemas"]["Erro"]

    assert erro["required"] == ["error"]
    interno = erro["properties"]["error"]
    assert interno["required"] == ["code", "message", "details"]
    assert interno["properties"]["code"]["type"] == "string"
    assert "enum" not in interno["properties"]["code"]
    assert interno["properties"]["message"]["type"] == "string"


def test_ca06_toda_operacao_declara_os_erros_da_regra_geral(contrato: dict[str, Any]) -> None:
    for metodo, caminho, operacao in _operacoes(contrato):
        esperados = {"500"}
        consulta = any(p.get("in") == "query" for p in operacao.get("parameters", []))
        if "requestBody" in operacao or consulta:
            esperados.add("400")
        if _logada(operacao):
            esperados |= {"401", "403"}
        if "{" in caminho:
            esperados.add("404")
        if metodo in ESCRITA:
            esperados |= {"409", "422"} if _logada(operacao) else {"429"}
        respostas = operacao["responses"]
        for codigo in esperados:
            assert codigo in respostas, (metodo, caminho, codigo)
            assert respostas[codigo]["content"]["application/json"]["schema"] == ERRO, (
                metodo,
                caminho,
                codigo,
            )


def _andar(no: Any, caminho: str = "") -> list[tuple[str, dict[str, Any]]]:
    if isinstance(no, dict):
        return [(caminho, no)] + [i for k, v in no.items() for i in _andar(v, f"{caminho}.{k}".lstrip("."))]
    if isinstance(no, list):
        return [i for v in no for i in _andar(v, caminho)]
    return []


def _tipos(no: dict[str, Any]) -> set[str]:
    tipo = no.get("type")
    return set(tipo) if isinstance(tipo, list) else {tipo} if isinstance(tipo, str) else set()


def test_ca08_nenhum_numero_fora_da_lista_de_excecoes(contrato: dict[str, Any]) -> None:
    numeros = {caminho for caminho, no in _andar(contrato) if "number" in _tipos(no)}

    assert numeros == NUMEROS_PERMITIDOS


def test_ca08_dinheiro_e_texto_decimal(contrato: dict[str, Any]) -> None:
    decimais = [no for _, no in _andar(contrato) if no.get("format") == "decimal"]

    assert decimais
    assert all("string" in _tipos(no) for no in decimais)


def test_ca08_datas_com_fuso_e_ids_uuid(contrato: dict[str, Any]) -> None:
    for nome_do_componente, componente in contrato["components"]["schemas"].items():
        for nome, campo in componente.get("properties", {}).items():
            if "$ref" in campo or "string" not in _tipos(campo):
                continue
            if nome.endswith("_em"):
                assert campo.get("format") in {"date-time", "date"}, (nome_do_componente, nome)
            if (nome == "id" or nome.endswith("_id")) and (
                nome_do_componente,
                nome,
            ) not in IDS_QUE_NAO_SAO_UUID:
                assert campo.get("format") == "uuid", (nome_do_componente, nome)


def test_ca09_todo_download_declara_o_tipo_de_conteudo_real(contrato: dict[str, Any]) -> None:
    downloads = []
    for metodo, caminho, operacao in _operacoes(contrato):
        for resposta in operacao["responses"].values():
            for tipo, conteudo in (resposta.get("content") or {}).items():
                if conteudo.get("schema", {}).get("format") == "binary":
                    downloads.append((metodo, caminho, tipo))

    assert len({(m, c) for m, c, _ in downloads}) >= 10
    genericos = [d for d in downloads if d[2] in {"application/json", "application/octet-stream"}]
    assert genericos == []


def test_ca09_os_envios_de_arquivo_sao_multipart(contrato: dict[str, Any]) -> None:
    multipart = [
        (metodo, caminho)
        for metodo, caminho, operacao in _operacoes(contrato)
        if "multipart/form-data" in operacao.get("requestBody", {}).get("content", {})
    ]

    assert len(multipart) >= 10


def test_ca09_as_listas_paginadas_declaram_o_cursor_e_a_pagina(contrato: dict[str, Any]) -> None:
    paginadas = 0
    for metodo, caminho, operacao in _operacoes(contrato):
        parametros = {p["name"] for p in operacao.get("parameters", [])}
        if metodo != "get" or "antes" not in parametros:
            continue
        paginadas += 1
        assert "limite" in parametros, caminho
        esquema = operacao["responses"]["200"]["content"]["application/json"]["schema"]
        assert {"itens", "tem_mais"} <= set(_componente(contrato, esquema["$ref"])["properties"]), caminho

    assert paginadas >= 10


def test_ca10_o_contrato_nao_traz_servidor_nem_exemplo(contrato: dict[str, Any]) -> None:
    assert "servers" not in contrato
    assert [caminho for caminho, no in _andar(contrato) if "example" in no or "examples" in no] == []
