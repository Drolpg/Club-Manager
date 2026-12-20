"""Ações gerais da comunicação para o feed e os comunicados (RF-167, ADR-026).

`GET comunicacao/acoes/` acrescenta `ver_feed`, `publicar_comunicado` e `ver_despublicados` depois dos
códigos dos documentos, pelas mesmas conferências das rotas, sem gravar auditoria e devolvendo lista vazia
a quem não lê a gestão.
"""

from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from comunicacao.domain.autorizacao import (
    ACAO_ENVIAR_DOCUMENTO,
    ACAO_GERENCIAR_CATEGORIAS,
    ACAO_PUBLICAR_COMUNICADO,
    ACAO_REGISTRAR_ATA,
    ACAO_VER_DESPUBLICADOS,
    ACAO_VER_DOCUMENTOS,
    ACAO_VER_FEED,
    PERM_PUBLICAR,
)
from comunicacao.tests.conftest import diretor
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/comunicacao/"
ACOES = f"{BASE}acoes/"
PAPEIS_DO_FEED = ("autor", "gerente", "leitor", "envia", "sem_cargo", "admin")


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


def _criar_despublicado(usuario: Usuario, titulo: str) -> str:
    cliente = apoio.cliente_de(usuario)
    criado = cliente.post(
        f"{BASE}comunicados/",
        {"tipo": "COMUNICADO", "titulo": titulo, "texto": "Texto do comunicado."},
        format="json",
    )
    assert criado.status_code == 201, criado.content
    comunicado_id = str(criado.json()["id"])
    despublicado = cliente.post(
        f"{BASE}comunicados/{comunicado_id}/despublicar/",
        {"motivo": "Revisão do texto."},
        format="json",
    )
    assert despublicado.status_code == 200, despublicado.content
    return comunicado_id


def test_acoes_do_feed_sao_o_mesmo_acesso_das_rotas_do_feed(papeis: dict[str, Usuario]) -> None:
    for papel in PAPEIS_DO_FEED:
        cliente = apoio.cliente_de(papeis[papel])
        resposta = cliente.get(ACOES)
        assert resposta.status_code == 200, (papel, resposta.content)
        acoes = resposta.json()["acoes"]

        feed = cliente.get(f"{BASE}comunicados/").status_code
        assert (ACAO_VER_FEED in acoes) is (feed == 200), papel

        publicar = cliente.post(f"{BASE}comunicados/", {}, format="json").status_code
        assert (ACAO_PUBLICAR_COMUNICADO in acoes) is (publicar not in (401, 403)), papel
        if ACAO_PUBLICAR_COMUNICADO in acoes:
            assert publicar == 400, papel


def test_ver_despublicados_so_para_quem_publica_ou_gerencia_e_a_lista_segue_a_regra(
    papeis: dict[str, Usuario],
) -> None:
    for papel in ("autor", "gerente", "admin"):
        acoes = apoio.cliente_de(papeis[papel]).get(ACOES).json()["acoes"]
        assert ACAO_VER_DESPUBLICADOS in acoes, papel

    for papel in ("leitor", "envia", "sem_cargo"):
        acoes = apoio.cliente_de(papeis[papel]).get(ACOES).json()["acoes"]
        assert ACAO_VER_DESPUBLICADOS not in acoes, papel

    outro_autor = diretor("outro.autor.feed", PERM_PUBLICAR)
    do_autor = _criar_despublicado(papeis["autor"], "Comunicado do autor")
    de_outro = _criar_despublicado(outro_autor, "Comunicado de outro autor")

    lista_do_autor = apoio.cliente_de(papeis["autor"]).get(f"{BASE}comunicados/despublicados/")
    assert lista_do_autor.status_code == 200
    assert [item["id"] for item in lista_do_autor.json()["itens"]] == [do_autor]

    lista_do_gerente = apoio.cliente_de(papeis["gerente"]).get(f"{BASE}comunicados/despublicados/")
    assert lista_do_gerente.status_code == 200
    assert {item["id"] for item in lista_do_gerente.json()["itens"]} == {do_autor, de_outro}


def test_o_admin_recebe_os_seis_codigos_na_ordem(papeis: dict[str, Usuario]) -> None:
    resposta = apoio.cliente_de(papeis["admin"]).get(ACOES)

    assert resposta.status_code == 200
    assert resposta.json()["acoes"] == [
        ACAO_VER_DOCUMENTOS,
        ACAO_ENVIAR_DOCUMENTO,
        ACAO_REGISTRAR_ATA,
        ACAO_VER_FEED,
        ACAO_PUBLICAR_COMUNICADO,
        ACAO_VER_DESPUBLICADOS,
        ACAO_GERENCIAR_CATEGORIAS,
    ]
    assert resposta.json()["acoes"] == [
        "ver_documentos",
        "enviar_documento",
        "registrar_ata",
        "ver_feed",
        "publicar_comunicado",
        "ver_despublicados",
        "gerenciar_categorias",
    ]


def test_acoes_do_feed_nao_gravam_auditoria_e_o_sem_cargo_recebe_lista_vazia(
    papeis: dict[str, Usuario],
) -> None:
    for papel in (*PAPEIS_DO_FEED, "atas"):
        resposta = _sem_auditoria(apoio.cliente_de(papeis[papel]))
        assert resposta.status_code == 200, papel
        if papel == "sem_cargo":
            assert resposta.json() == {"acoes": []}

    assert APIClient().get(ACOES).status_code == 401
