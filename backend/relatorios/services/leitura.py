"""Ler tudo de um relatório no mesmo instante, para o arquivo e para a tela."""

from collections.abc import Iterator
from contextlib import contextmanager

from django.db import connection, transaction


@contextmanager
def do_mesmo_instante() -> Iterator[None]:
    """Todos os números do mesmo instante (D2, R9), sem poder gravar nada.

    O PostgreSQL só aceita mudar o nível como primeiro comando da transação; dentro de um bloco atômico (os
    testes), a leitura segue nele.
    """
    if connection.in_atomic_block:
        yield
        return
    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
        yield
