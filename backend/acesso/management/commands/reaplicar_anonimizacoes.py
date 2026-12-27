import sys
import uuid
from datetime import datetime
from typing import Any

from django.core.management.base import BaseCommand, CommandError
from django.db import connection
from django.db.migrations.loader import MigrationLoader

from acesso.services import anonimizacao


class Command(BaseCommand):
    help = (
        "Anonimiza de novo, no banco de uma cópia restaurada, as contas anonimizadas depois dela. Usado pelo "
        "roteiro de restauração. Lê da entrada padrão uma conta por linha, `ID|data`, muda todas ou nenhuma "
        "e mostra só contagens. Não tem volta."
    )

    def handle(self, *args: Any, **options: Any) -> None:
        anonimizadas = _ler(sys.stdin.read())
        _exigir_banco_conhecido()
        feito = anonimizacao.reaplicar(anonimizadas)
        self.stdout.write(
            f"Anonimizadas de novo: {feito.reaplicadas}. Já estavam anonimizadas: {feito.ja_anonimizadas}. "
            f"Não existem nesta cópia: {feito.inexistentes}. Administradores ativos: {feito.admins_ativos}."
        )
        if feito.admins_ativos == 0:
            self.stdout.write("Nenhum administrador ativo: crie um com `manage.py criar_admin`.")


def _ler(texto: str) -> dict[uuid.UUID, datetime]:
    """A lista inteira ou nada: pular uma linha estragada traria alguém de volta sem ninguém saber."""
    anonimizadas: dict[uuid.UUID, datetime] = {}
    for numero, linha in enumerate(texto.splitlines(), start=1):
        if not linha.strip():
            continue
        try:
            codigo, quando = linha.strip().split("|")
            conta, data = uuid.UUID(codigo), datetime.fromisoformat(quando)
        except ValueError:
            raise _linha_estragada(numero) from None
        if data.tzinfo is None:
            raise _linha_estragada(numero)
        anonimizadas[conta] = min(data, anonimizadas.get(conta, data))
    return anonimizadas


def _linha_estragada(numero: int) -> CommandError:
    # Sem repetir a linha: não se sabe o que veio nela.
    return CommandError(f"A linha {numero} da lista não é `ID|data`. Nada foi mudado.")


def _exigir_banco_conhecido() -> None:
    """Esta versão não sabe que dados pessoais uma mais nova passou a guardar, nem funciona no banco dela."""
    carregador = MigrationLoader(connection)
    if set(carregador.applied_migrations) - set(carregador.disk_migrations):
        raise CommandError("O banco é de uma versão mais nova do sistema que esta. Nada foi mudado.")
