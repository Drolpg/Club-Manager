"""As migrações de `notificacoes` aplicam, revertem e aplicam de novo (RNF-05)."""

import uuid

import pytest
from django.core.management import call_command
from django.db import connection
from django.db.migrations.executor import MigrationExecutor

from notificacoes.models import PreferenciaDeAlerta

DA_CAIXA = {"notificacoes_notificacao", "notificacoes_preferenciadealerta"}
DO_PUSH = {"notificacoes_aparelhodepush", "notificacoes_enviodepush"}


def _tabelas() -> set[str]:
    return {nome for nome in connection.introspection.table_names() if nome.startswith("notificacoes_")}


def _colunas_da_preferencia() -> set[str]:
    with connection.cursor() as cursor:
        descricao = connection.introspection.get_table_description(cursor, "notificacoes_preferenciadealerta")
    return {coluna.name for coluna in descricao}


@pytest.mark.django_db(transaction=True)
def test_migracoes_de_notificacoes_sao_reversiveis() -> None:
    assert _tabelas() == DA_CAIXA | DO_PUSH
    assert "push" in _colunas_da_preferencia()
    usuario_id = uuid.uuid7()
    PreferenciaDeAlerta.objects.create(usuario_id=usuario_id, email_informativos=False, push=False)

    try:
        MigrationExecutor(connection).migrate([("notificacoes", "0002_aparelho_e_envio_de_push")])
        assert _colunas_da_preferencia() == {"usuario_id", "aviso_na_tela", "email_informativos"}

        MigrationExecutor(connection).migrate([("notificacoes", "0001_notificacao_e_preferencia")])
        assert _tabelas() == DA_CAIXA

        # De volta ao fim: a preferência continua, e o push volta ligado, que é o padrão.
        call_command("migrate", "notificacoes", verbosity=0)
        preferencia = PreferenciaDeAlerta.objects.get(usuario_id=usuario_id)
        assert (preferencia.email_informativos, preferencia.push) == (False, True)

        call_command("migrate", "notificacoes", "zero", verbosity=0)
        assert _tabelas() == set()
    finally:
        call_command("migrate", verbosity=0)

    assert _tabelas() == DA_CAIXA | DO_PUSH
    assert "push" in _colunas_da_preferencia()
