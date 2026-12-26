"""Ações gerais e por item dos motivos de decisão em `aprovacoes` (RF-169, RN-005, ADR-026).

Confere `gerenciar_motivos` em `GET aprovacoes/acoes/`, o campo `acoes` em motivos ativos e inativos,
a recusa para diretor com acesso total sem papel de admin, a ausência de auditoria na leitura e a
paridade com as rotas de escrita e com `GET aprovacoes/tipos-de-decisao/`.
"""

from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from aprovacoes.domain.decisores import (
    ACAO_GERENCIAR_MOTIVOS,
    ACAO_VER_SOLICITACOES,
    acoes_do_motivo,
    acoes_gerais,
)
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/aprovacoes/"
ACOES = f"{BASE}acoes/"
MOTIVOS = f"{BASE}motivos/"
TIPOS_DE_DECISAO = f"{BASE}tipos-de-decisao/"
TIPO_APROVAR = "solicitacao.aprovar"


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
    com_total = apoio.criar_diretor("total.motivos")
    apoio.dar_cargo(com_total)
    apoio.conceder(com_total, "acesso.total")

    com_cargo = apoio.criar_diretor("cargo.motivos")
    apoio.dar_cargo(com_cargo)
    apoio.conceder(com_cargo, "solicitacoes.auto_aprovar")

    sem_cargo = apoio.criar_diretor("solto.motivos")

    return {
        "admin": apoio.criar_admin("adm.motivos"),
        "com_total": com_total,
        "com_cargo": com_cargo,
        "sem_cargo": sem_cargo,
    }


@pytest.mark.parametrize(
    ("le_gestao", "ator_admin", "esperado"),
    [
        (True, True, (ACAO_VER_SOLICITACOES, ACAO_GERENCIAR_MOTIVOS)),
        (True, False, (ACAO_VER_SOLICITACOES,)),
        (False, True, (ACAO_GERENCIAR_MOTIVOS,)),
        (False, False, ()),
    ],
)
def test_funcao_pura_acoes_gerais_de_aprovacoes(
    le_gestao: bool, ator_admin: bool, esperado: tuple[str, ...]
) -> None:
    assert acoes_gerais(le_gestao, ator_admin=ator_admin) == esperado


@pytest.mark.parametrize(
    ("ativo", "ator_admin", "esperado"),
    [
        (True, True, ("editar", "desativar")),
        (False, True, ("editar", "reativar")),
        (True, False, ()),
        (False, False, ()),
    ],
)
def test_funcao_pura_acoes_do_motivo(ativo: bool, ator_admin: bool, esperado: tuple[str, ...]) -> None:
    assert acoes_do_motivo(ativo=ativo, ator_admin=ator_admin) == esperado


@pytest.mark.parametrize(
    ("perfil", "esperado"),
    [
        ("admin", [ACAO_VER_SOLICITACOES, ACAO_GERENCIAR_MOTIVOS]),
        ("com_total", [ACAO_VER_SOLICITACOES]),
        ("com_cargo", [ACAO_VER_SOLICITACOES]),
        ("sem_cargo", []),
    ],
)
def test_acoes_gerais_informa_gerenciar_motivos_so_para_admin_ativo(perfil: str, esperado: list[str]) -> None:
    resposta = _get_sem_auditoria(apoio.cliente_de(_perfis()[perfil]), ACOES)

    assert resposta.status_code == 200
    assert resposta.json() == {"acoes": esperado}


def test_anonimo_recebe_401_nas_rotas_de_motivos() -> None:
    anonimo = APIClient()

    assert anonimo.get(ACOES).status_code == 401
    assert anonimo.get(MOTIVOS).status_code == 401
    assert anonimo.get(TIPOS_DE_DECISAO).status_code == 401
    assert anonimo.post(MOTIVOS, {"tipo_de_decisao": TIPO_APROVAR, "texto": "Teste"}).status_code == 401


def test_paridade_gerenciar_motivos_com_rotas_de_escrita_todos_e_tipos_de_decisao() -> None:
    perfis = _perfis()
    cli_admin = apoio.cliente_de(perfis["admin"])
    criado = cli_admin.post(
        MOTIVOS, {"tipo_de_decisao": TIPO_APROVAR, "texto": "Motivo base paridade"}, format="json"
    )
    assert criado.status_code == 201, criado.content
    motivo_id = criado.json()["id"]

    for nome, usuario in perfis.items():
        cliente = apoio.cliente_de(usuario)
        acoes = _get_sem_auditoria(cliente, ACOES).json()["acoes"]
        gerencia = ACAO_GERENCIAR_MOTIVOS in acoes

        tipos_resp = _get_sem_auditoria(cliente, TIPOS_DE_DECISAO)
        assert tipos_resp.status_code == (200 if gerencia else 403), (nome, tipos_resp.status_code)

        todos_resp = _get_sem_auditoria(cliente, MOTIVOS, {"todos": "1"})
        assert todos_resp.status_code == (200 if gerencia else 403), (nome, todos_resp.status_code)

        criar_resp = cliente.post(
            MOTIVOS,
            {"tipo_de_decisao": TIPO_APROVAR, "texto": f"Motivo criado por {nome}"},
            format="json",
        )
        assert criar_resp.status_code == (201 if gerencia else 403), (nome, criar_resp.status_code)

        if not gerencia:
            for sufixo, corpo in (
                ("editar", {"texto": "Tentativa sem admin"}),
                ("desativar", None),
                ("reativar", None),
            ):
                resp = cliente.post(f"{MOTIVOS}{motivo_id}/{sufixo}/", corpo, format="json")
                assert resp.status_code == 403, (nome, sufixo, resp.status_code)


def test_acoes_nos_motivos_por_estado_perfil_e_paridade_com_as_rotas() -> None:
    perfis = _perfis()
    cli_admin = apoio.cliente_de(perfis["admin"])

    criado = cli_admin.post(
        MOTIVOS, {"tipo_de_decisao": TIPO_APROVAR, "texto": "Motivo ativo inicial"}, format="json"
    )
    assert criado.status_code == 201, criado.content
    assert criado.json()["acoes"] == ["editar", "desativar"]
    motivo_id = criado.json()["id"]

    # Não admin com leitura de gestão (inclusive acesso total) vê motivos ativos com `acoes: []`.
    for nome in ("com_total", "com_cargo"):
        lista = _get_sem_auditoria(apoio.cliente_de(perfis[nome]), MOTIVOS)
        assert lista.status_code == 200
        assert lista.json()
        assert all(item["acoes"] == [] for item in lista.json()), nome

    # Paridade para estado ativo e estado inativo sob o admin.
    for estado_ativo in (True, False):
        for indice, acao in enumerate(("editar", "desativar", "reativar")):
            item_resp = cli_admin.post(
                MOTIVOS,
                {"tipo_de_decisao": TIPO_APROVAR, "texto": f"Paridade {estado_ativo} {indice}"},
                format="json",
            )
            assert item_resp.status_code == 201, item_resp.content
            item_id = item_resp.json()["id"]
            if not estado_ativo:
                des = cli_admin.post(f"{MOTIVOS}{item_id}/desativar/")
                assert des.status_code == 200
                assert des.json()["acoes"] == ["editar", "reativar"]

            lista_admin = _get_sem_auditoria(cli_admin, MOTIVOS, {"todos": "1"}).json()
            item = next(m for m in lista_admin if m["id"] == item_id)
            esperado_acoes = ["editar", "desativar"] if estado_ativo else ["editar", "reativar"]
            assert item["acoes"] == esperado_acoes

            oferecida = acao in item["acoes"]
            corpo = {"texto": f"Editado {estado_ativo} {indice}"} if acao == "editar" else None
            resp = cli_admin.post(f"{MOTIVOS}{item_id}/{acao}/", corpo, format="json")

            if oferecida:
                assert resp.status_code == 200, (estado_ativo, acao, resp.content)
                if acao == "desativar":
                    assert resp.json()["ativo"] is False
                    assert resp.json()["acoes"] == ["editar", "reativar"]
                elif acao == "reativar":
                    assert resp.json()["ativo"] is True
                    assert resp.json()["acoes"] == ["editar", "desativar"]
                else:
                    assert resp.json()["acoes"] == esperado_acoes
            else:
                assert resp.status_code == 422, (estado_ativo, acao, resp.content)
                codigo = "JA_ESTA_ATIVO" if acao == "reativar" else "JA_ESTA_INATIVO"
                assert resp.json()["error"]["code"] == codigo

    # Confirma que desativar e reativar aceitam corpo vazio sem erro de validação.
    desativado = cli_admin.post(f"{MOTIVOS}{motivo_id}/desativar/")
    assert desativado.status_code == 200
    assert desativado.json()["acoes"] == ["editar", "reativar"]
    reativado = cli_admin.post(f"{MOTIVOS}{motivo_id}/reativar/")
    assert reativado.status_code == 200
    assert reativado.json()["acoes"] == ["editar", "desativar"]
