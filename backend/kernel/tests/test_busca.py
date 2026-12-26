"""A extensão que faz a busca ignorar acento (RF-172) aplica, reverte e aplica de novo (RNF-05)."""

import pytest
from django.core.management import call_command
from django.db import connection


def _existe_a_extensao() -> bool:
    with connection.cursor() as cursor:
        cursor.execute("SELECT count(*) FROM pg_extension WHERE extname = 'unaccent'")
        return bool(cursor.fetchone()[0])


@pytest.mark.django_db(transaction=True)
def test_a_migracao_da_extensao_e_reversivel() -> None:
    assert _existe_a_extensao()

    try:
        call_command("migrate", "kernel", "0001_chave_de_idempotencia", verbosity=0)
        assert not _existe_a_extensao()
    finally:
        call_command("migrate", verbosity=0)

    assert _existe_a_extensao()
