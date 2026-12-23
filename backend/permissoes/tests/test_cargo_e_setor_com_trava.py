"""Classificar e conceder leem o cargo e o setor com trava: desativar no meio não deixa diretor sem leitura.

Os cargos e setores são criados aqui: um teste transacional anterior pode ter esvaziado os dados semeados.
"""

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from permissoes.catalogo import CONVITES_GERENCIAR
from permissoes.models import Cargo, Classificacao, Setor
from permissoes.services import cargos_e_setores, classificacao, concessoes
from tests.apoio import criar_admin, criar_diretor
from tests.concorrencia import cruzar

pytestmark = pytest.mark.django_db(transaction=True)


def test_classificar_nao_usa_o_cargo_que_esta_sendo_desativado() -> None:
    admin, diretor = criar_admin(), criar_diretor()
    cargo = Cargo.objects.create(nome="Cargo da corrida")

    segunda = cruzar(
        lambda: cargos_e_setores.desativar(Cargo, ator_id=admin.id, item_id=cargo.id),
        lambda: classificacao.classificar(admin.id, diretor.id, cargo.id, []),
    )

    assert segunda == "CARGO_INATIVO"
    assert not Classificacao.objects.exists()


def test_classificar_nao_usa_o_setor_que_esta_sendo_desativado() -> None:
    admin, diretor = criar_admin(), criar_diretor()
    cargo = Cargo.objects.create(nome="Cargo da corrida")
    setor = Setor.objects.create(nome="Setor da corrida")

    segunda = cruzar(
        lambda: cargos_e_setores.desativar(Setor, ator_id=admin.id, item_id=setor.id),
        lambda: classificacao.classificar(admin.id, diretor.id, cargo.id, [setor.id]),
    )

    assert segunda == "SETOR_INATIVO"
    assert not Classificacao.objects.exists()


@pytest.mark.parametrize(("alvo_tipo", "modelo"), [("CARGO", Cargo), ("SETOR", Setor)])
def test_conceder_le_o_alvo_com_trava(alvo_tipo: str, modelo: type[Cargo] | type[Setor]) -> None:
    """Conceder a um cargo inativo é aceito, então a trava não muda a resposta: o teste olha a consulta."""
    admin = criar_admin()
    alvo = modelo.objects.create(nome="Alvo da concessão")

    with CaptureQueriesContext(connection) as consultas:
        concessoes.conceder(admin.id, CONVITES_GERENCIAR, alvo_tipo, alvo.id)

    travadas = [q["sql"] for q in consultas.captured_queries if "FOR UPDATE" in q["sql"]]
    assert any(modelo._meta.db_table in sql for sql in travadas)
