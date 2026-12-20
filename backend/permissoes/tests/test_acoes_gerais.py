"""Ações gerais de permissões: `GET permissoes/acoes/` (RF-169, ADR-026).

Devolve o que quem pergunta pode administrar em `permissoes` agora (`gerenciar_cargos`, `gerenciar_setores`
e `gerenciar_permissoes`), pelas mesmas conferências das rotas reais, sem gravar auditoria.
"""

import uuid
from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from permissoes.domain.autorizacao import (
    ACAO_GERENCIAR_CARGOS,
    ACAO_GERENCIAR_PERMISSOES,
    ACAO_GERENCIAR_SETORES,
    acoes_gerais,
)
from permissoes.services import autorizacao
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/permissoes/"
ACOES = f"{BASE}acoes/"


@pytest.mark.parametrize(
    ("ativo", "admin", "esperado"),
    [
        (True, True, (ACAO_GERENCIAR_CARGOS, ACAO_GERENCIAR_SETORES, ACAO_GERENCIAR_PERMISSOES)),
        (True, False, ()),
        (False, True, ()),
        (False, False, ()),
    ],
)
def test_funcao_pura_acoes_gerais_decide_por_situacao_e_papel(
    ativo: bool, admin: bool, esperado: tuple[str, ...]
) -> None:
    assert acoes_gerais(ativo=ativo, admin=admin) == esperado


def _perfis() -> dict[str, Usuario]:
    com_total = apoio.criar_diretor("total.perm.acoes")
    apoio.dar_cargo(com_total)
    apoio.conceder(com_total, "acesso.total")

    com_cargo = apoio.criar_diretor("cargo.perm.acoes")
    apoio.dar_cargo(com_cargo)

    sem_cargo = apoio.criar_diretor("solto.perm.acoes")

    return {
        "admin": apoio.criar_admin("adm.perm.acoes"),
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
        ("admin", [ACAO_GERENCIAR_CARGOS, ACAO_GERENCIAR_SETORES, ACAO_GERENCIAR_PERMISSOES]),
        ("com_total", []),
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


def test_servicos_de_autorizacao_para_ator_inexistente_devolvem_vazio() -> None:
    desconhecido = uuid.uuid4()

    assert autorizacao.acoes_gerais(desconhecido) == ()
    assert autorizacao.contexto_do_ator(desconhecido) == {"ator_ativo": False, "ator_admin": False}


def test_paridade_entre_acoes_gerais_e_as_rotas_reais() -> None:
    for nome, usuario in _perfis().items():
        cliente = apoio.cliente_de(usuario)
        resposta = _get_sem_auditoria(cliente)
        assert resposta.status_code == 200, (nome, resposta.content)
        acoes = resposta.json()["acoes"]

        criar_cargo = cliente.post(f"{BASE}cargos/", {"nome": f"Cargo {nome}"})
        assert (ACAO_GERENCIAR_CARGOS in acoes) is (criar_cargo.status_code == 201), nome
        if ACAO_GERENCIAR_CARGOS not in acoes:
            assert criar_cargo.status_code == 403, nome

        criar_setor = cliente.post(f"{BASE}setores/", {"nome": f"Setor {nome}"})
        assert (ACAO_GERENCIAR_SETORES in acoes) is (criar_setor.status_code == 201), nome
        if ACAO_GERENCIAR_SETORES not in acoes:
            assert criar_setor.status_code == 403, nome

        catalogo_resp = cliente.get(f"{BASE}catalogo/")
        assert (ACAO_GERENCIAR_PERMISSOES in acoes) is (catalogo_resp.status_code == 200), nome
        if ACAO_GERENCIAR_PERMISSOES not in acoes:
            assert catalogo_resp.status_code == 403, nome

        concessoes_resp = cliente.get(f"{BASE}concessoes/")
        assert (ACAO_GERENCIAR_PERMISSOES in acoes) is (concessoes_resp.status_code == 200), nome
        if ACAO_GERENCIAR_PERMISSOES not in acoes:
            assert concessoes_resp.status_code == 403, nome

        referencias_resp = cliente.get(f"{BASE}referencias/")
        assert (ACAO_GERENCIAR_PERMISSOES in acoes) is (referencias_resp.status_code == 200), nome
        if ACAO_GERENCIAR_PERMISSOES not in acoes:
            assert referencias_resp.status_code == 403, nome
