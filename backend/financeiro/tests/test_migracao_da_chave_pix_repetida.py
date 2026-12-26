"""A migração do índice das chaves Pix ativas para se já houver repetidas, sem mudar nada, e tem volta."""

from collections.abc import Iterator
from typing import Any

import pytest
from django.core.management import call_command
from django.db import connection
from django.db.migrations.executor import MigrationExecutor

from financeiro.models import ChavePix

pytestmark = pytest.mark.django_db(transaction=True)

ANTES = [("financeiro", "0004_orcamento_de_evento")]
DEPOIS = [("financeiro", "0005_chave_pix_ativa_sem_repeticao")]
INDICE = "chave_pix_ativa_unica"


def _migrar(alvo: list[tuple[str, str]]) -> None:
    MigrationExecutor(connection).migrate(alvo)


def _tem_indice() -> bool:
    with connection.cursor() as cursor:
        return INDICE in connection.introspection.get_constraints(cursor, ChavePix._meta.db_table)


@pytest.fixture(autouse=True)
def _sem_o_indice() -> Iterator[None]:
    _migrar(ANTES)
    try:
        yield
    finally:
        ChavePix.objects.all()._raw_delete("default")
        call_command("migrate", verbosity=0)


def _gravar(chave: str, *, ativa: bool = True) -> Any:
    return ChavePix.objects.create(
        tipo="EMAIL", chave=chave, nome_recebedor="Clube", cidade="Campinas", ativa=ativa
    )


def test_para_e_diz_so_a_quantidade_e_o_que_fazer() -> None:
    for letra in "aaabbc":
        _gravar(f"{letra}@clube.example")
    antes = list(ChavePix.objects.order_by("id").values())

    with pytest.raises(RuntimeError) as parada:
        _migrar(DEPOIS)

    mensagem = str(parada.value)
    assert "Chaves Pix ativas repetidas: 2." in mensagem
    assert "desative" in mensagem
    assert "clube.example" not in mensagem
    assert list(ChavePix.objects.order_by("id").values()) == antes
    assert not _tem_indice()


def test_repetida_desativada_nao_impede_e_a_migracao_tem_volta() -> None:
    _gravar("a@clube.example")
    _gravar("a@clube.example", ativa=False)

    _migrar(DEPOIS)
    assert _tem_indice()

    _migrar(ANTES)
    assert not _tem_indice()
    assert ChavePix.objects.count() == 2
