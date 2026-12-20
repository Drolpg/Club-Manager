"""Ações gerais e por item das categorias de evento em `eventos` (RF-169, RN-005, ADR-026).

Confere `gerenciar_categorias` em `GET eventos/acoes/`, o campo `acoes` em categorias ativas e inativas
para todos os perfis incluindo acesso total, ausência de auditoria na leitura e paridade com as rotas.
"""

import uuid
from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from eventos.domain.autorizacao import (
    ACAO_GERENCIAR_CATEGORIAS,
    ACAO_PROPOR_EVENTO,
    ACAO_VER_EVENTOS,
    PERM_APROVAR,
    PERM_CANCELAR,
    PERM_PROPOR,
    FatosDoEvento,
    acoes_da_categoria,
    acoes_gerais_eventos,
)
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/eventos/"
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
    com_total = apoio.criar_diretor("total.cat.ev")
    apoio.dar_cargo(com_total)
    apoio.conceder(com_total, "acesso.total")

    com_perms = apoio.criar_diretor("perms.cat.ev")
    apoio.dar_cargo(com_perms)
    for perm in (PERM_PROPOR, PERM_APROVAR, PERM_CANCELAR):
        apoio.conceder(com_perms, perm)

    com_cargo = apoio.criar_diretor("cargo.cat.ev")
    apoio.dar_cargo(com_cargo)

    sem_cargo = apoio.criar_diretor("solto.cat.ev")

    return {
        "admin": apoio.criar_admin("adm.cat.ev"),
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
def test_funcao_pura_acoes_da_categoria_de_evento(
    ativa: bool, ator_admin: bool, esperado: tuple[str, ...]
) -> None:
    assert acoes_da_categoria(ativa=ativa, ator_admin=ator_admin) == esperado


def test_funcao_pura_acoes_gerais_eventos_inclui_gerenciar_categorias_so_para_admin() -> None:
    ator_id = uuid.uuid4()
    fatos_admin = FatosDoEvento(
        ator_id=ator_id,
        le_gestao=True,
        tem_cargo_ativo=False,
        e_admin=True,
        pode_propor=True,
        pode_aprovar=True,
        pode_cancelar=True,
        proponente_id=None,
        situacao=None,
    )
    fatos_nao_admin = FatosDoEvento(
        ator_id=ator_id,
        le_gestao=True,
        tem_cargo_ativo=True,
        e_admin=False,
        pode_propor=True,
        pode_aprovar=True,
        pode_cancelar=True,
        proponente_id=None,
        situacao=None,
    )

    assert acoes_gerais_eventos(fatos_admin) == (
        ACAO_VER_EVENTOS,
        ACAO_PROPOR_EVENTO,
        ACAO_GERENCIAR_CATEGORIAS,
    )
    assert acoes_gerais_eventos(fatos_nao_admin) == (ACAO_VER_EVENTOS, ACAO_PROPOR_EVENTO)


@pytest.mark.parametrize(
    ("perfil", "esperado"),
    [
        ("admin", [ACAO_VER_EVENTOS, ACAO_PROPOR_EVENTO, ACAO_GERENCIAR_CATEGORIAS]),
        ("com_total", [ACAO_VER_EVENTOS, ACAO_PROPOR_EVENTO]),
        ("com_perms", [ACAO_VER_EVENTOS, ACAO_PROPOR_EVENTO]),
        ("com_cargo", [ACAO_VER_EVENTOS]),
        ("sem_cargo", []),
    ],
)
def test_acoes_gerais_de_eventos_por_perfil_incluindo_acesso_total(perfil: str, esperado: list[str]) -> None:
    resposta = _get_sem_auditoria(apoio.cliente_de(_perfis()[perfil]), ACOES)

    assert resposta.status_code == 200
    assert resposta.json() == {"acoes": esperado}


def test_anonimo_recebe_401_nas_rotas_de_categorias_de_evento() -> None:
    anonimo = APIClient()

    assert anonimo.get(ACOES).status_code == 401
    assert anonimo.get(CATEGORIAS).status_code == 401
    assert anonimo.post(CATEGORIAS, {"nome": "Treino extra"}).status_code == 401


def test_paridade_acoes_e_rotas_de_categorias_de_evento() -> None:
    perfis = _perfis()
    cli_admin = apoio.cliente_de(perfis["admin"])

    criada = cli_admin.post(CATEGORIAS, {"nome": "Torneio interno"}, format="json")
    assert criada.status_code == 201, criada.content
    assert criada.json()["acoes"] == ["editar", "desativar"]
    cat_id = criada.json()["id"]

    # Outra categoria desativada para conferir `todas=1` em admin vs não admin.
    inativa_id = cli_admin.post(CATEGORIAS, {"nome": "Temporária antiga"}, format="json").json()["id"]
    des = cli_admin.post(f"{CATEGORIAS}{inativa_id}/desativar/")
    assert des.status_code == 200
    assert des.json()["ativa"] is False
    assert des.json()["acoes"] == ["editar", "reativar"]

    for nome, usuario in perfis.items():
        cliente = apoio.cliente_de(usuario)
        acoes = _get_sem_auditoria(cliente, ACOES).json()["acoes"]
        gerencia = ACAO_GERENCIAR_CATEGORIAS in acoes
        assert gerencia is (nome == "admin"), nome

        criar_resp = cliente.post(CATEGORIAS, {"nome": f"Evento {nome}"}, format="json")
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
    editada = cli_admin.post(f"{CATEGORIAS}{cat_id}/editar/", {"nome": "Torneio do clube"}, format="json")
    assert editada.status_code == 200
    assert editada.json()["acoes"] == ["editar", "desativar"]

    desativada = cli_admin.post(f"{CATEGORIAS}{cat_id}/desativar/")
    assert desativada.status_code == 200
    assert desativada.json()["ativa"] is False
    assert desativada.json()["acoes"] == ["editar", "reativar"]

    editada_inativa = cli_admin.post(
        f"{CATEGORIAS}{cat_id}/editar/", {"nome": "Torneio arquivado"}, format="json"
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
