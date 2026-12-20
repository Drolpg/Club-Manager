"""Ações gerais de acesso: `GET acesso/acoes/` (RF-169, ADR-026).

Devolve o que quem pergunta pode administrar em `acesso` agora (`gerenciar_usuarios` e `gerenciar_convites`),
pelas mesmas conferências das rotas reais, sem gravar auditoria.
"""

from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from acesso.domain.autorizacao import (
    ACAO_GERENCIAR_CONVITES,
    ACAO_GERENCIAR_USUARIOS,
    acoes_gerais,
)
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/acesso/"
ACOES = f"{BASE}acoes/"


@pytest.mark.parametrize(
    ("ativo", "admin", "pode_convites", "esperado"),
    [
        (True, True, True, (ACAO_GERENCIAR_USUARIOS, ACAO_GERENCIAR_CONVITES)),
        (True, True, False, (ACAO_GERENCIAR_USUARIOS,)),
        (True, False, True, (ACAO_GERENCIAR_CONVITES,)),
        (True, False, False, ()),
        (False, True, True, ()),
        (False, False, True, ()),
    ],
)
def test_funcao_pura_acoes_gerais_decide_por_situacao_papel_e_porta(
    ativo: bool, admin: bool, pode_convites: bool, esperado: tuple[str, ...]
) -> None:
    assert acoes_gerais(ativo=ativo, admin=admin, pode_gerenciar_convites=pode_convites) == esperado


def _perfis() -> dict[str, Usuario]:
    com_convites = apoio.criar_diretor("conv.acoes")
    apoio.dar_cargo(com_convites)
    apoio.conceder(com_convites, "convites.gerenciar")

    com_total = apoio.criar_diretor("total.acoes")
    apoio.dar_cargo(com_total)
    apoio.conceder(com_total, "acesso.total")

    com_cargo = apoio.criar_diretor("cargo.acoes")
    apoio.dar_cargo(com_cargo)

    sem_cargo = apoio.criar_diretor("solto.acoes")

    return {
        "admin": apoio.criar_admin("adm.acoes.acesso"),
        "com_convites": com_convites,
        "com_total": com_total,
        "com_cargo": com_cargo,
        "sem_cargo": sem_cargo,
    }


def _get_sem_auditoria(cliente: APIClient) -> Any:
    with CaptureQueriesContext(connection) as consultas:
        resposta = cliente.get(ACOES)
    inserts = [
        q["sql"]
        for q in consultas.captured_queries
        if q["sql"].lstrip().upper().startswith("INSERT") and "auditoria" in q["sql"]
    ]
    assert inserts == []
    return resposta


@pytest.mark.parametrize(
    ("perfil", "esperado"),
    [
        ("admin", [ACAO_GERENCIAR_USUARIOS, ACAO_GERENCIAR_CONVITES]),
        ("com_convites", [ACAO_GERENCIAR_CONVITES]),
        ("com_total", [ACAO_GERENCIAR_CONVITES]),
        ("com_cargo", []),
        ("sem_cargo", []),
    ],
)
def test_acoes_gerais_devolve_os_codigos_de_cada_perfil(perfil: str, esperado: list[str]) -> None:
    usuario = _perfis()[perfil]

    resposta = _get_sem_auditoria(apoio.cliente_de(usuario))

    assert resposta.status_code == 200
    assert resposta.json() == {"acoes": esperado}


def test_anonimo_recebe_401_nas_acoes_gerais() -> None:
    resposta = APIClient().get(ACOES)

    assert resposta.status_code == 401


def test_paridade_entre_acoes_gerais_e_as_rotas_reais() -> None:
    for nome, usuario in _perfis().items():
        cliente = apoio.cliente_de(usuario)
        resposta = _get_sem_auditoria(cliente)
        assert resposta.status_code == 200, (nome, resposta.content)
        acoes = resposta.json()["acoes"]

        usuarios_resp = cliente.get(f"{BASE}usuarios/")
        assert (ACAO_GERENCIAR_USUARIOS in acoes) is (usuarios_resp.status_code == 200), nome

        convites_lista = cliente.get(f"{BASE}convites/")
        assert (ACAO_GERENCIAR_CONVITES in acoes) is (convites_lista.status_code == 200), nome

        convites_criar = cliente.post(f"{BASE}convites/")
        assert (ACAO_GERENCIAR_CONVITES in acoes) is (convites_criar.status_code == 201), nome
