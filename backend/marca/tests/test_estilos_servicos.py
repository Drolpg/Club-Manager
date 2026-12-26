"""Estilos do clube no banco: o que ele garante sozinho, sem o serviço, e a migração de ida e volta."""

import uuid
from typing import Any

import pytest
from django.core.exceptions import ValidationError
from django.db import IntegrityError, connection, transaction
from django.db.migrations.executor import MigrationExecutor
from django.db.utils import DatabaseError

from marca.models import EstiloDoClube

_GATILHO = "estilo_do_clube_sem_exclusao"


def _gravar(**campos: Any) -> EstiloDoClube:
    autor = uuid.uuid7()
    padrao = {"nome": "Centenário", "base": "escuro", "cor": "#6D28D9", "vaga": 1}
    return EstiloDoClube.objects.create(
        **{**padrao, "criado_por_id": autor, "atualizado_por_id": autor, **campos}
    )


def _existe(consulta: str, nome: str) -> bool:
    with connection.cursor() as cursor:
        cursor.execute(consulta, [nome])
        return cursor.fetchone() is not None


def _tabela_e_gatilho() -> tuple[bool, bool, bool]:
    return (
        "marca_estilodoclube" in connection.introspection.table_names(),
        _existe("SELECT 1 FROM pg_trigger WHERE tgname = %s", _GATILHO),
        _existe("SELECT 1 FROM pg_proc WHERE proname = %s", _GATILHO),
    )


@pytest.mark.django_db
class TestBanco:
    def test_guarda_dois_ativos_e_varios_desativados(self) -> None:
        _gravar(nome="Um", vaga=1)
        _gravar(nome="Dois", vaga=2)
        for _ in range(3):
            _gravar(nome="Guardado", vaga=None)

        assert EstiloDoClube.objects.filter(vaga__isnull=False).count() == 2
        assert EstiloDoClube.objects.count() == 5

    @pytest.mark.parametrize(
        ("campos", "restricao"),
        [
            ({"nome": "Outro", "vaga": 1}, "marca_estilo_vaga_unica"),
            ({"nome": "Outro", "vaga": 0}, "marca_estilo_vaga_valida"),
            ({"nome": "Outro", "vaga": 3}, "marca_estilo_vaga_valida"),
            ({"nome": "CENTENÁRIO", "vaga": 2}, "marca_estilo_nome_ativo_unico"),
            ({"base": "neutro", "vaga": None}, "marca_estilo_base_valida"),
            ({"cor": "#6d28d9", "vaga": None}, "marca_estilo_cor_valida"),
            ({"cor": "red", "vaga": None}, "marca_estilo_cor_valida"),
            ({"cor": "#12345", "vaga": None}, "marca_estilo_cor_valida"),
        ],
    )
    def test_recusa_o_que_o_servico_nao_deixaria_passar(self, campos: dict[str, Any], restricao: str) -> None:
        _gravar()

        with pytest.raises(IntegrityError, match=restricao), transaction.atomic():
            _gravar(**campos)

        assert EstiloDoClube.objects.count() == 1

    def test_o_nome_de_um_desativado_pode_ser_usado_por_um_ativo(self) -> None:
        _gravar(vaga=None)
        _gravar(vaga=1)

        assert EstiloDoClube.objects.count() == 2

    def test_nao_se_apaga_pelo_modelo_pela_consulta_nem_pelo_banco(self) -> None:
        estilo = _gravar()

        with pytest.raises(ValidationError):
            estilo.delete()
        with pytest.raises(DatabaseError, match="nao pode ser apagado"), transaction.atomic():
            EstiloDoClube.objects.filter(id=estilo.id).delete()
        with (
            connection.cursor() as cursor,
            pytest.raises(DatabaseError, match="nao pode ser apagado"),
            transaction.atomic(),
        ):
            cursor.execute("DELETE FROM marca_estilodoclube WHERE id = %s", [str(estilo.id)])

        assert EstiloDoClube.objects.filter(id=estilo.id).exists()


@pytest.mark.django_db(transaction=True)
def test_a_migracao_vai_e_volta_com_estilos_gravados() -> None:
    _gravar()
    assert _tabela_e_gatilho() == (True, True, True)

    try:
        MigrationExecutor(connection).migrate([("marca", "0001_configuracao_e_ativos_de_marca")])
        assert _tabela_e_gatilho() == (False, False, False)
        assert "marca_configuracaodemarca" in connection.introspection.table_names()
    finally:
        executor = MigrationExecutor(connection)
        executor.migrate(executor.loader.graph.leaf_nodes())

    assert _tabela_e_gatilho() == (True, True, True)
    assert EstiloDoClube.objects.count() == 0
    _gravar()
