"""O nome das pessoas, para os módulos que não importam `acesso` (o context map da marca)."""

import uuid

import pytest
from pytest_django import DjangoAssertNumQueries

from permissoes import public as permissoes
from tests.apoio import Situacao, Usuario, criar_diretor

pytestmark = pytest.mark.django_db


def test_nomes_de_traz_ativos_e_inativos_numa_consulta_so(
    admin: Usuario, django_assert_num_queries: DjangoAssertNumQueries
) -> None:
    inativo = criar_diretor("saiu", situacao=Situacao.INATIVO)

    with django_assert_num_queries(1):
        nomes = permissoes.nomes_de([admin.id, inativo.id, admin.id, uuid.uuid4()])

    assert nomes == {admin.id: admin.nome, inativo.id: inativo.nome}


def test_nomes_de_ninguem_nao_consulta(django_assert_num_queries: DjangoAssertNumQueries) -> None:
    with django_assert_num_queries(0):
        assert permissoes.nomes_de([]) == {}
