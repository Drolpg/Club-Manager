"""Tratadores dos eventos de `acesso` em `relatorios` (ADR-003)."""

from acesso import public as acesso
from kernel import events, fila
from relatorios import tasks


def ao_anonimizar(_evento: acesso.UsuarioAnonimizado) -> None:
    """Os arquivos já gerados podem ter o nome da pessoa. Saem depois do commit, fora da transação."""
    # O que a fila não aceitar vence no prazo normal do arquivo, como sem a anonimização.
    fila.agendar(tasks.retirar_arquivos)


def registrar() -> None:
    events.subscribe(acesso.UsuarioAnonimizado, ao_anonimizar)
