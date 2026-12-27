"""As migrações de `acesso` aplicam, revertem e aplicam de novo (RNF-05)."""

import pytest
from django.core.management import call_command
from django.db import connection
from django.db.migrations.executor import MigrationExecutor

from acesso.models import Usuario
from acesso.tests.conftest import criar_diretor

TABELAS = {"acesso_usuario", "acesso_convite", "acesso_sessaodoaplicativo", "acesso_trocadeemail"}


def _tabelas() -> set[str]:
    return {nome for nome in connection.introspection.table_names() if nome.startswith("acesso_")}


def _restricoes() -> set[str]:
    with connection.cursor() as cursor:
        return {
            nome
            for tabela in _tabelas()
            for nome in connection.introspection.get_constraints(cursor, tabela)
            if nome.startswith(("usuario_", "sessao_do_aplicativo_"))
        }


@pytest.mark.django_db(transaction=True)
def test_migracoes_de_acesso_sao_reversiveis() -> None:
    assert _tabelas() == TABELAS
    restricoes = _restricoes()
    assert {"usuario_email_unico", "sessao_do_aplicativo_uma_ativa_por_instalacao"} <= restricoes
    criar_diretor("bia")

    try:
        MigrationExecutor(connection).migrate([("acesso", "0003_convite_usado_por_opcional")])
        assert _tabelas() == {"acesso_usuario", "acesso_convite"}

        MigrationExecutor(connection).migrate([("acesso", "0001_usuario")])
        assert _tabelas() == {"acesso_usuario"}
        # Reverter o convite e a sessão do aplicativo não perde os usuários.
        assert Usuario.objects.filter(nome_de_usuario="bia").exists()

        call_command("migrate", "acesso", "zero", verbosity=0)
        assert _tabelas() == set()
    finally:
        call_command("migrate", verbosity=0)

    assert _tabelas() == TABELAS
    assert _restricoes() == restricoes
