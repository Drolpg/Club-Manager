"""Referências de permissões: `GET permissoes/referencias/` (RF-169).

Devolve cargos ativos, setores ativos e usuários ativos ordenados por nome, projetados apenas em `id` e
`nome`, somente para o admin e sem gravar auditoria.
"""

from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from kernel.errors import BusinessError
from permissoes.models import Cargo, Setor
from permissoes.services import cargos_e_setores, consulta
from tests import apoio
from tests.apoio import Situacao, Usuario

pytestmark = pytest.mark.django_db

REFERENCIAS = "/api/v1/permissoes/referencias/"


def _get_sem_auditoria(cliente: APIClient) -> Any:
    with CaptureQueriesContext(connection) as consultas:
        resposta = cliente.get(REFERENCIAS)
    inserts = [
        q["sql"]
        for q in consultas.captured_queries
        if q["sql"].lstrip().upper().startswith("INSERT") and "auditoria" in q["sql"]
    ]
    assert inserts == []
    return resposta


def test_referencias_retorna_ativos_ordenados_por_nome_so_com_id_e_nome(
    admin: Usuario, client_admin: APIClient
) -> None:
    cargo_ativo = cargos_e_setores.criar(Cargo, ator_id=admin.id, nome="Assessor")
    cargo_inativo = cargos_e_setores.criar(Cargo, ator_id=admin.id, nome="Cargo Inativo")
    cargos_e_setores.desativar(Cargo, ator_id=admin.id, item_id=cargo_inativo.id)

    setor_ativo = cargos_e_setores.criar(Setor, ator_id=admin.id, nome="Auditoria Interna")
    setor_inativo = cargos_e_setores.criar(Setor, ator_id=admin.id, nome="Setor Inativo")
    cargos_e_setores.desativar(Setor, ator_id=admin.id, item_id=setor_inativo.id)

    dir_zeca = apoio.criar_diretor("zeca.ref")
    dir_bruno = apoio.criar_diretor("bruno.ref")
    dir_amanda = apoio.criar_diretor("amanda.ref")
    dir_inativo = apoio.criar_diretor("inativo.ref", Situacao.INATIVO)
    dir_aguardando = apoio.criar_diretor("aguardando.ref", Situacao.AGUARDANDO_VERIFICACAO)

    resposta = _get_sem_auditoria(client_admin)

    assert resposta.status_code == 200
    corpo = resposta.json()
    assert set(corpo) == {"cargos", "setores", "usuarios"}

    for chave in ("cargos", "setores", "usuarios"):
        itens = corpo[chave]
        assert itens
        assert all(set(item) == {"id", "nome"} for item in itens), chave
        assert [item["nome"] for item in itens] == sorted(item["nome"] for item in itens), chave

    ids_cargos = {item["id"] for item in corpo["cargos"]}
    assert str(cargo_ativo.id) in ids_cargos
    assert str(cargo_inativo.id) not in ids_cargos

    ids_setores = {item["id"] for item in corpo["setores"]}
    assert str(setor_ativo.id) in ids_setores
    assert str(setor_inativo.id) not in ids_setores

    ids_usuarios = {item["id"] for item in corpo["usuarios"]}
    assert {str(admin.id), str(dir_zeca.id), str(dir_bruno.id), str(dir_amanda.id)} <= ids_usuarios
    assert str(dir_inativo.id) not in ids_usuarios
    assert str(dir_aguardando.id) not in ids_usuarios


def test_referencias_recusa_nao_admin_inclusive_acesso_total() -> None:
    sem_cargo = apoio.criar_diretor("semcargo.ref")

    com_cargo = apoio.criar_diretor("comcargo.ref")
    apoio.dar_cargo(com_cargo)

    com_total = apoio.criar_diretor("comtotal.ref")
    apoio.dar_cargo(com_total)
    apoio.conceder(com_total, "acesso.total")

    for usuario in (sem_cargo, com_cargo, com_total):
        resposta = apoio.cliente_de(usuario).get(REFERENCIAS)
        assert resposta.status_code == 403, usuario.nome_de_usuario
        assert resposta.json()["error"]["code"] == "PERMISSION_DENIED"


def test_referencias_exige_sessao() -> None:
    resposta = APIClient().get(REFERENCIAS)

    assert resposta.status_code == 401
    assert resposta.json()["error"]["code"] == "NOT_AUTHENTICATED"


def test_servico_referencias_exige_admin() -> None:
    diretor = apoio.criar_diretor("svc.ref")
    apoio.conceder(diretor, "acesso.total")

    with pytest.raises(BusinessError) as erro:
        consulta.referencias(diretor.id)

    assert (erro.value.status, erro.value.code) == (403, "PERMISSION_DENIED")
