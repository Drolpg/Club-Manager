"""O resumo do conteúdo de um envio (ADR-030): o que muda o resumo e o que não muda."""

import json
from typing import Any

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile, TemporaryUploadedFile
from django.test.client import encode_multipart
from rest_framework.parsers import JSONParser, MultiPartParser
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory

from kernel.idempotencia import resumo_do_conteudo

CAMPOS = {"valor": "150.00", "origem": "Patrocinador"}


def _resumo_json(texto: str) -> str:
    pedido = APIRequestFactory().post("/", data=texto, content_type="application/json")
    return resumo_do_conteudo(Request(pedido, parsers=[JSONParser()]).data)


def _pedido_multipart(campos: dict[str, Any], separador: str = "separador") -> Request:
    pedido = APIRequestFactory().post(
        "/",
        data=encode_multipart(separador, campos),
        content_type=f"multipart/form-data; boundary={separador}",
    )
    return Request(pedido, parsers=[MultiPartParser()])


def _resumo_multipart(campos: dict[str, Any], separador: str = "separador") -> str:
    return resumo_do_conteudo(_pedido_multipart(campos, separador).data)


def _arquivo(nome: str = "nota.pdf", conteudo: bytes = b"%PDF-1", tipo: str = "application/pdf") -> Any:
    return SimpleUploadedFile(nome, conteudo, content_type=tipo)


def test_a_ordem_dos_campos_e_os_espacos_do_json_nao_contam() -> None:
    assert _resumo_json('{"a": 1, "b": {"c": 2, "d": 3}}') == _resumo_json('{"b":{"d":3,"c":2},"a":1}')


@pytest.mark.parametrize(
    "outro",
    [
        {"a": 2, "b": [1, 2]},
        {"a": "1", "b": [1, 2]},
        {"a": True, "b": [1, 2]},
        {"a": 1, "b": [2, 1]},
        {"a": 1, "b": [1, 2], "c": None},
        {"a": 1},
        {},
    ],
)
def test_valor_tipo_ordem_da_lista_e_campo_do_json_contam(outro: dict[str, Any]) -> None:
    assert _resumo_json(json.dumps({"a": 1, "b": [1, 2]})) != _resumo_json(json.dumps(outro))


def test_texto_que_nao_vira_utf8_tambem_tem_resumo() -> None:
    assert _resumo_json(r'{"a": "\ud800"}') != _resumo_json(r'{"a": "\ud801"}')


def test_a_ordem_dos_campos_e_o_separador_do_multipart_nao_contam() -> None:
    direto = _resumo_multipart({**CAMPOS, "arquivo": _arquivo()}, "um")
    invertido = {"arquivo": _arquivo(), **dict(reversed(CAMPOS.items()))}

    assert _resumo_multipart(invertido, "outro") == direto


@pytest.mark.parametrize(
    ("campos", "arquivo"),
    [
        ({**CAMPOS, "valor": "151.00"}, {"arquivo": {}}),
        ({**CAMPOS, "extra": ""}, {"arquivo": {}}),
        (CAMPOS, {}),
        (CAMPOS, {"anexo": {}}),
        (CAMPOS, {"arquivo": {"nome": "outra.pdf"}}),
        (CAMPOS, {"arquivo": {"conteudo": b"%PDF-2"}}),
        (CAMPOS, {"arquivo": {"tipo": "image/png"}}),
    ],
    ids=["valor", "campo a mais", "sem arquivo", "nome do campo", "nome do arquivo", "bytes", "tipo"],
)
def test_campo_valor_e_arquivo_do_multipart_contam(
    campos: dict[str, str], arquivo: dict[str, dict[str, Any]]
) -> None:
    outro = {**campos, **{campo: _arquivo(**partes) for campo, partes in arquivo.items()}}

    assert _resumo_multipart({**CAMPOS, "arquivo": _arquivo()}) != _resumo_multipart(outro)


def test_a_fronteira_entre_nome_e_valor_conta() -> None:
    assert _resumo_multipart({"ab": "c"}) != _resumo_multipart({"a": "bc"})
    assert _resumo_multipart({"a": ["b", "c"]}) != _resumo_multipart({"a": ["bc"]})


def test_o_arquivo_volta_ao_inicio_para_a_validacao_ler() -> None:
    dados: Any = _pedido_multipart({"arquivo": _arquivo(conteudo=b"%PDF-conteudo")}).data

    resumo_do_conteudo(dados)

    assert dados["arquivo"].read() == b"%PDF-conteudo"


def test_o_arquivo_temporario_e_lido_em_partes_e_volta_ao_inicio() -> None:
    grande = b"x" * (TemporaryUploadedFile.DEFAULT_CHUNK_SIZE + 10)
    em_memoria: Any = _pedido_multipart({"arquivo": _arquivo("grande.pdf", grande)}).data
    with TemporaryUploadedFile("grande.pdf", "application/pdf", len(grande), None) as temporario:
        temporario.write(grande)
        em_disco = em_memoria.copy()
        em_disco["arquivo"] = temporario

        assert resumo_do_conteudo(em_disco) == resumo_do_conteudo(em_memoria)
        assert temporario.tell() == 0
