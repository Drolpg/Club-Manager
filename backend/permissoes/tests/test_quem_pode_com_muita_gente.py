"""Saber quem pode custa o mesmo com pouca ou com muita gente, e a resposta é a de perguntar por cada um."""

import uuid
from collections.abc import Callable
from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from permissoes import public as permissoes
from permissoes.catalogo import CONVITES_GERENCIAR
from permissoes.domain.resolucao import ACESSO_TOTAL
from permissoes.models import Cargo, Setor
from permissoes.services import classificacao, concessoes
from tests.apoio import Situacao, Usuario, conceder, criar_diretor, dar_cargo

pytestmark = pytest.mark.django_db


def _consultas(chamada: Callable[[], Any]) -> int:
    with CaptureQueriesContext(connection) as consultas:
        chamada()
    return len(consultas)


def _gente(prefixo: str, quantos: int) -> list[uuid.UUID]:
    """Diretores com cargo que têm a permissão."""
    pessoas = [criar_diretor(f"{prefixo}{i}") for i in range(quantos)]
    for pessoa in pessoas:
        dar_cargo(pessoa)
        conceder(pessoa, CONVITES_GERENCIAR)
    return [pessoa.id for pessoa in pessoas]


def test_quem_pode_nao_consulta_por_pessoa(admin: Usuario) -> None:
    _gente("um", 2)
    com_dois = _consultas(lambda: permissoes.quem_pode(CONVITES_GERENCIAR))
    _gente("dois", 10)

    assert len(permissoes.quem_pode(CONVITES_GERENCIAR)) == 13
    assert _consultas(lambda: permissoes.quem_pode(CONVITES_GERENCIAR)) == com_dois


def test_quem_le_gestao_nao_consulta_por_pessoa(admin: Usuario) -> None:
    ids = [admin.id, *_gente("ges", 8)]

    com_dois = _consultas(lambda: permissoes.quem_le_gestao(ids[:2]))

    assert permissoes.quem_le_gestao(ids) == set(ids)
    assert _consultas(lambda: permissoes.quem_le_gestao(ids)) == com_dois


def test_a_resposta_em_lote_e_a_de_perguntar_por_cada_um(admin: Usuario) -> None:
    """Cada caminho da permissão e cada motivo de não a ter, inclusive cargo e setor desativados."""
    cargo, cargo_parado = Cargo.objects.create(nome="Concede"), Cargo.objects.create(nome="Parado")
    setor, setor_parado = Setor.objects.create(nome="Concede"), Setor.objects.create(nome="Parado")
    comum = Cargo.objects.create(nome="Comum")
    for tipo, alvo in (("CARGO", cargo), ("CARGO", cargo_parado), ("SETOR", setor), ("SETOR", setor_parado)):
        concessoes.conceder(admin.id, CONVITES_GERENCIAR, tipo, alvo.id)
    pessoas = {
        nome: criar_diretor(nome)
        for nome in ("cargo", "cargo.off", "setor", "setor.off", "individual", "total", "nada")
    }
    classificados = {
        "cargo": (cargo, []),
        "cargo.off": (cargo_parado, []),
        "setor": (comum, [setor.id, setor_parado.id]),
        "setor.off": (comum, [setor_parado.id]),
        "nada": (comum, []),
    }
    for nome, (do_cargo, setores) in classificados.items():
        classificacao.classificar(admin.id, pessoas[nome].id, do_cargo.id, setores)
    conceder(pessoas["individual"], CONVITES_GERENCIAR)
    concessoes.conceder(admin.id, ACESSO_TOTAL, "USUARIO", pessoas["total"].id)
    inativo = criar_diretor("inativo", Situacao.INATIVO)
    dar_cargo(inativo)
    conceder(inativo, CONVITES_GERENCIAR)
    for item in (cargo_parado, setor_parado):
        item.desativar()
        item.save()
    todos = [admin.id, inativo.id, *(p.id for p in pessoas.values()), uuid.uuid4()]

    podem = permissoes.quem_pode(CONVITES_GERENCIAR)

    assert set(podem) == {uid for uid in todos if permissoes.pode(uid, CONVITES_GERENCIAR)}
    assert set(podem) == {admin.id, *(pessoas[n].id for n in ("cargo", "setor", "individual", "total"))}
    leem = permissoes.quem_le_gestao(todos)
    assert leem == {uid for uid in todos if permissoes.le_gestao(uid)}
    assert leem == {admin.id, *(pessoas[n].id for n in ("cargo", "setor", "setor.off", "nada"))}
