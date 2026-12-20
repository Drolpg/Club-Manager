"""Ações gerais da comunicação para os documentos (ADR-026).

`GET comunicacao/acoes/` devolve o que quem pergunta vê ou inicia, pelas mesmas conferências das rotas, e a
lista vazia a quem não lê a gestão. A leitura não grava auditoria. O feed acrescenta os códigos dele depois.
"""

from typing import Any

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from comunicacao.domain.autorizacao import (
    ACAO_ENVIAR_DOCUMENTO,
    ACAO_REGISTRAR_ATA,
    ACAO_VER_DOCUMENTOS,
)
from comunicacao.tests.conftest import diretor
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/comunicacao/"
ACOES = f"{BASE}acoes/"


def _perfis() -> dict[str, Usuario]:
    return {
        "admin": apoio.criar_admin("adm.acoes.com"),
        "envia": diretor("envia.acoes", "comunicacao.enviar_documentos"),
        "atas": diretor("atas.acoes", "comunicacao.registrar_atas"),
        "gerente": diretor("gerente.acoes", "comunicacao.gerenciar"),
        "leitor": diretor("leitor.acoes"),
        "sem_cargo": apoio.criar_diretor("solto.acoes.com"),
    }


def _sem_auditoria(cliente: APIClient) -> Any:
    with CaptureQueriesContext(connection) as consultas:
        resposta = cliente.get(ACOES)
    inserts = [
        q["sql"]
        for q in consultas.captured_queries
        if q["sql"].lstrip().upper().startswith("INSERT") and "auditoria" in q["sql"]
    ]
    assert inserts == []
    return resposta


def _vazio() -> dict[str, Any]:
    arquivo = SimpleUploadedFile("vazio.pdf", b"", content_type="application/pdf")
    return {"arquivo": arquivo}


def test_acoes_gerais_sao_o_mesmo_acesso_das_rotas_de_documentos() -> None:
    for nome, usuario in _perfis().items():
        cliente = apoio.cliente_de(usuario)
        resposta = _sem_auditoria(cliente)
        assert resposta.status_code == 200, (nome, resposta.content)
        acoes = resposta.json()["acoes"]
        lista = cliente.get(f"{BASE}documentos/").status_code
        assert (ACAO_VER_DOCUMENTOS in acoes) is (lista == 200), nome
        envio = cliente.post(f"{BASE}documentos/", _vazio(), format="multipart").status_code
        assert (ACAO_ENVIAR_DOCUMENTO in acoes) is (envio not in (401, 403)), nome
        ata = cliente.post(f"{BASE}documentos/atas/", _vazio(), format="multipart").status_code
        assert (ACAO_REGISTRAR_ATA in acoes) is (ata not in (401, 403)), nome


def test_quem_nao_le_a_gestao_recebe_lista_vazia_e_o_anonimo_401() -> None:
    perfis = _perfis()

    resposta = apoio.cliente_de(perfis["sem_cargo"]).get(ACOES)

    assert resposta.status_code == 200
    assert resposta.json() == {"acoes": []}
    assert APIClient().get(ACOES).status_code == 401


@pytest.mark.parametrize(
    ("papel", "esperado"),
    [
        ("gerente", ["ver_documentos", "ver_feed", "ver_despublicados"]),
        ("leitor", ["ver_documentos", "ver_feed"]),
        ("envia", ["ver_documentos", "enviar_documento", "ver_feed"]),
        ("atas", ["ver_documentos", "registrar_ata", "ver_feed"]),
        (
            "admin",
            [
                "ver_documentos",
                "enviar_documento",
                "registrar_ata",
                "ver_feed",
                "publicar_comunicado",
                "ver_despublicados",
                "gerenciar_categorias",
            ],
        ),
    ],
)
def test_so_quem_gerencia_ve_so_os_documentos_e_o_admin_tem_os_tres(papel: str, esperado: list[str]) -> None:
    resposta = apoio.cliente_de(_perfis()[papel]).get(ACOES)

    assert resposta.status_code == 200
    assert resposta.json()["acoes"] == esperado


def test_acoes_gerais_nao_gravam_auditoria() -> None:
    for usuario in _perfis().values():
        assert _sem_auditoria(apoio.cliente_de(usuario)).status_code == 200
