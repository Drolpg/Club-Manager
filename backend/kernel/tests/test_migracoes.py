"""A migração do `kernel` aplica, reverte e aplica de novo (ADR-030)."""

import pytest
from django.core.management import call_command
from django.db import connection


def _existe_a_tabela() -> bool:
    return "kernel_chavedeidempotencia" in connection.introspection.table_names()


@pytest.mark.django_db(transaction=True)
def test_a_migracao_da_chave_de_idempotencia_e_reversivel() -> None:
    assert _existe_a_tabela()

    try:
        call_command("migrate", "kernel", "zero", verbosity=0)
        assert not _existe_a_tabela()
    finally:
        call_command("migrate", verbosity=0)

    assert _existe_a_tabela()
