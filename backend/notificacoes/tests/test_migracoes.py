"""As migrações de `notificacoes` aplicam, revertem e aplicam de novo (RNF-05)."""

import uuid

import pytest
from django.core.management import call_command
from django.db import connection
from django.db.migrations.executor import MigrationExecutor

from notificacoes.models import Notificacao, PreferenciaDeAlerta

DA_CAIXA = {"notificacoes_notificacao", "notificacoes_preferenciadealerta"}
DO_PUSH = {"notificacoes_aparelhodepush", "notificacoes_enviodepush"}


def _tabelas() -> set[str]:
    return {nome for nome in connection.introspection.table_names() if nome.startswith("notificacoes_")}


def _colunas(tabela: str) -> set[str]:
    with connection.cursor() as cursor:
        descricao = connection.introspection.get_table_description(cursor, tabela)
    return {coluna.name for coluna in descricao}


def _colunas_da_preferencia() -> set[str]:
    return _colunas("notificacoes_preferenciadealerta")


def _gravar_sem_os_destaques() -> uuid.UUID:
    """Grava como a versão anterior do código grava: sem citar a coluna que ela não conhece."""
    notificacao_id = uuid.uuid7()
    with connection.cursor() as cursor:
        cursor.execute(
            "INSERT INTO notificacoes_notificacao (id, destinatario_id, tipo, pede_acao, titulo, texto,"
            " item_tipo, item_id, caminho, chave, criada_em, email_situacao, email_tentativas)"
            " VALUES (%s, %s, 'teste', false, 'Título', 'Texto', 'cobranca', %s, '/', %s, now(),"
            " 'PENDENTE', 0)",
            [notificacao_id, uuid.uuid7(), uuid.uuid7(), str(notificacao_id)],
        )
    return notificacao_id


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


@pytest.mark.django_db(transaction=True)
def test_os_destaques_chegam_vazios_a_quem_ja_existia_e_a_quem_nao_os_conhece() -> None:
    """RF-195: a coluna nova não quebra os avisos antigos nem a versão que ainda estiver no ar na troca."""
    try:
        MigrationExecutor(connection).migrate([("notificacoes", "0003_preferencia_de_push")])
        assert "destaques" not in _colunas("notificacoes_notificacao")
        antiga = _gravar_sem_os_destaques()

        call_command("migrate", "notificacoes", verbosity=0)
        durante_a_troca = _gravar_sem_os_destaques()

        for notificacao_id in (antiga, durante_a_troca):
            assert Notificacao.objects.get(pk=notificacao_id).destaques == []
    finally:
        call_command("migrate", verbosity=0)
