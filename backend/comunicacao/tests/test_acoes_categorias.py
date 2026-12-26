"""Ações gerais e por item das categorias de documento em `comunicacao` (RF-169, RN-005, ADR-026).

Confere `gerenciar_categorias` em `GET comunicacao/acoes/`, o campo `acoes` em categorias ativas e inativas
para todos os perfis incluindo acesso total, ausência de auditoria na leitura e paridade com as rotas.
"""

import uuid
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
    PERM_ENVIAR_DOCUMENTOS,
    PERM_GERENCIAR,
    PERM_PUBLICAR,
    PERM_REGISTRAR_ATAS,
    Fatos,
    acoes_da_categoria,
    acoes_gerais_comunicacao,
)
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/comunicacao/"
ACOES = f"{BASE}acoes/"
CATEGORIAS = f"{BASE}categorias/"
REFERENCIAS = f"{BASE}referencias/"


def _inserts_auditoria(consultas: CaptureQueriesContext) -> list[str]:
    return [
        q["sql"]
        for q in consultas.captured_queries
        if q["sql"].lstrip().upper().startswith("INSERT") and "auditoria" in q["sql"]
    ]


def _get_sem_auditoria(cliente: APIClient, url: str, params: dict[str, str] | None = None) -> Any:
    with CaptureQueriesContext(connection) as consultas:
        resposta = cliente.get(url, params or {})
    assert _inserts_auditoria(consultas) == []
    return resposta


def _perfis() -> dict[str, Usuario]:
    com_total = apoio.criar_diretor("total.cat.com")
    apoio.dar_cargo(com_total)
    apoio.conceder(com_total, "acesso.total")

    com_perms = apoio.criar_diretor("perms.cat.com")
    apoio.dar_cargo(com_perms)
    for perm in (PERM_PUBLICAR, PERM_GERENCIAR, PERM_ENVIAR_DOCUMENTOS, PERM_REGISTRAR_ATAS):
        apoio.conceder(com_perms, perm)

    com_cargo = apoio.criar_diretor("cargo.cat.com")
    apoio.dar_cargo(com_cargo)

    sem_cargo = apoio.criar_diretor("solto.cat.com")

    return {
        "admin": apoio.criar_admin("adm.cat.com"),
        "com_total": com_total,
        "com_perms": com_perms,
        "com_cargo": com_cargo,
        "sem_cargo": sem_cargo,
    }


@pytest.mark.parametrize(
    ("ativa", "ator_admin", "esperado"),
    [
        (True, True, ("editar", "desativar")),
        (False, True, ("editar", "reativar")),
        (True, False, ()),
        (False, False, ()),
    ],
)
def test_funcao_pura_acoes_da_categoria_de_documento(
    ativa: bool, ator_admin: bool, esperado: tuple[str, ...]
) -> None:
    assert acoes_da_categoria(ativa=ativa, ator_admin=ator_admin) == esperado


def test_funcao_pura_acoes_gerais_comunicacao_inclui_gerenciar_categorias_so_para_admin() -> None:
    ator_id = uuid.uuid4()
    fatos_admin = Fatos(
        ator_id=ator_id,
        le_gestao=True,
        pode_publicar=True,
        pode_gerenciar=True,
        pode_enviar_documentos=True,
        pode_registrar_atas=True,
        e_admin=True,
    )
    fatos_nao_admin = Fatos(
        ator_id=ator_id,
        le_gestao=True,
        pode_publicar=True,
        pode_gerenciar=True,
        pode_enviar_documentos=True,
        pode_registrar_atas=True,
        e_admin=False,
    )

    assert acoes_gerais_comunicacao(fatos_admin) == (
        ACAO_VER_DOCUMENTOS,
        ACAO_ENVIAR_DOCUMENTO,
        ACAO_REGISTRAR_ATA,
        ACAO_VER_FEED,
        ACAO_PUBLICAR_COMUNICADO,
        ACAO_VER_DESPUBLICADOS,
        ACAO_GERENCIAR_CATEGORIAS,
    )
    assert acoes_gerais_comunicacao(fatos_nao_admin) == (
        ACAO_VER_DOCUMENTOS,
        ACAO_ENVIAR_DOCUMENTO,
        ACAO_REGISTRAR_ATA,
        ACAO_VER_FEED,
        ACAO_PUBLICAR_COMUNICADO,
        ACAO_VER_DESPUBLICADOS,
    )


@pytest.mark.parametrize(
    ("perfil", "esperado"),
    [
        (
            "admin",
            [
                ACAO_VER_DOCUMENTOS,
                ACAO_ENVIAR_DOCUMENTO,
                ACAO_REGISTRAR_ATA,
                ACAO_VER_FEED,
                ACAO_PUBLICAR_COMUNICADO,
                ACAO_VER_DESPUBLICADOS,
                ACAO_GERENCIAR_CATEGORIAS,
            ],
        ),
        (
            "com_total",
            [
                ACAO_VER_DOCUMENTOS,
                ACAO_ENVIAR_DOCUMENTO,
                ACAO_REGISTRAR_ATA,
                ACAO_VER_FEED,
                ACAO_PUBLICAR_COMUNICADO,
                ACAO_VER_DESPUBLICADOS,
            ],
        ),
        (
            "com_perms",
            [
                ACAO_VER_DOCUMENTOS,
                ACAO_ENVIAR_DOCUMENTO,
                ACAO_REGISTRAR_ATA,
                ACAO_VER_FEED,
                ACAO_PUBLICAR_COMUNICADO,
                ACAO_VER_DESPUBLICADOS,
            ],
        ),
        ("com_cargo", [ACAO_VER_DOCUMENTOS, ACAO_VER_FEED]),
        ("sem_cargo", []),
    ],
)
def test_acoes_gerais_de_comunicacao_por_perfil_incluindo_acesso_total(
    perfil: str, esperado: list[str]
) -> None:
    resposta = _get_sem_auditoria(apoio.cliente_de(_perfis()[perfil]), ACOES)

    assert resposta.status_code == 200
    assert resposta.json() == {"acoes": esperado}


def test_anonimo_recebe_401_nas_rotas_de_categorias_de_documento() -> None:
    anonimo = APIClient()

    assert anonimo.get(ACOES).status_code == 401
    assert anonimo.get(CATEGORIAS).status_code == 401
    assert anonimo.post(CATEGORIAS, {"nome": "Regimento"}).status_code == 401


def test_paridade_acoes_e_rotas_de_categorias_de_documento() -> None:
    perfis = _perfis()
    cli_admin = apoio.cliente_de(perfis["admin"])

    criada = cli_admin.post(CATEGORIAS, {"nome": "Contratos"}, format="json")
    assert criada.status_code == 201, criada.content
    assert criada.json()["acoes"] == ["editar", "desativar"]
    cat_id = criada.json()["id"]

    inativa_id = cli_admin.post(CATEGORIAS, {"nome": "Modelos antigos"}, format="json").json()["id"]
    des = cli_admin.post(f"{CATEGORIAS}{inativa_id}/desativar/")
    assert des.status_code == 200
    assert des.json()["ativa"] is False
    assert des.json()["acoes"] == ["editar", "reativar"]

    for nome, usuario in perfis.items():
        cliente = apoio.cliente_de(usuario)
        acoes = _get_sem_auditoria(cliente, ACOES).json()["acoes"]
        gerencia = ACAO_GERENCIAR_CATEGORIAS in acoes
        assert gerencia is (nome == "admin"), nome

        criar_resp = cliente.post(CATEGORIAS, {"nome": f"Doc {nome}"}, format="json")
        assert criar_resp.status_code == (201 if gerencia else 403), nome

        lista_todas = _get_sem_auditoria(cliente, CATEGORIAS, {"todas": "1"})
        if nome == "sem_cargo":
            assert lista_todas.status_code == 403
        else:
            assert lista_todas.status_code == 200
            itens = lista_todas.json()
            ids = {item["id"] for item in itens}
            if gerencia:
                assert {cat_id, inativa_id} <= ids
                por_id = {item["id"]: item for item in itens}
                assert por_id[cat_id]["acoes"] == ["editar", "desativar"]
                assert por_id[inativa_id]["acoes"] == ["editar", "reativar"]
            else:
                assert cat_id in ids
                assert inativa_id not in ids
                assert all(item["acoes"] == [] for item in itens), nome

        if not gerencia:
            for sufixo, corpo in (
                ("editar", {"nome": "Sem admin"}),
                ("desativar", None),
                ("reativar", None),
            ):
                assert (
                    cliente.post(f"{CATEGORIAS}{cat_id}/{sufixo}/", corpo, format="json").status_code == 403
                )

    # Admin executa editar, desativar e reativar sobre a categoria acompanhando `acoes`.
    editada = cli_admin.post(f"{CATEGORIAS}{cat_id}/editar/", {"nome": "Contratos oficiais"}, format="json")
    assert editada.status_code == 200
    assert editada.json()["acoes"] == ["editar", "desativar"]

    desativada = cli_admin.post(f"{CATEGORIAS}{cat_id}/desativar/")
    assert desativada.status_code == 200
    assert desativada.json()["ativa"] is False
    assert desativada.json()["acoes"] == ["editar", "reativar"]

    editada_inativa = cli_admin.post(
        f"{CATEGORIAS}{cat_id}/editar/", {"nome": "Contratos arquivados"}, format="json"
    )
    assert editada_inativa.status_code == 200
    assert editada_inativa.json()["acoes"] == ["editar", "reativar"]

    reativada = cli_admin.post(f"{CATEGORIAS}{cat_id}/reativar/")
    assert reativada.status_code == 200
    assert reativada.json()["ativa"] is True
    assert reativada.json()["acoes"] == ["editar", "desativar"]

    # `referencias/` continua devolvendo categorias simples sem `acoes`.
    refs = _get_sem_auditoria(cli_admin, REFERENCIAS)
    assert refs.status_code == 200
    assert refs.json()["categorias"]
    assert all(set(item) == {"id", "nome"} for item in refs.json()["categorias"])
