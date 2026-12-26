"""Editar a categoria de documento: o rastro do nome e o nome repetido em duas edições cruzadas (RF-141)."""

import pytest

from auditoria import public as auditoria
from comunicacao.models import CategoriaDeDocumento
from comunicacao.services import categorias
from tests.apoio import Usuario, criar_admin
from tests.concorrencia import cruzar


@pytest.mark.django_db
def test_editar_registra_o_nome_antigo_e_o_novo(admin: Usuario) -> None:
    categoria = CategoriaDeDocumento.objects.create(nome="Nome antigo")

    categorias.editar(admin.id, categoria.id, " Nome novo ")

    [registro] = auditoria.historico_do_item("categoria_de_documento", categoria.id)
    assert registro.dados == {"nome_anterior": "Nome antigo", "nome": "Nome novo"}


@pytest.mark.django_db(transaction=True)
def test_o_mesmo_nome_em_duas_edicoes_ao_mesmo_tempo_e_erro_de_negocio() -> None:
    admin = criar_admin()
    uma = CategoriaDeDocumento.objects.create(nome="Primeira")
    outra = CategoriaDeDocumento.objects.create(nome="Segunda")

    segunda = cruzar(
        lambda: categorias.editar(admin.id, uma.id, "Contratos"),
        lambda: categorias.editar(admin.id, outra.id, "contratos"),
    )

    assert segunda == "CATEGORIA_JA_EXISTE"
    outra.refresh_from_db()
    assert outra.nome == "Segunda"
    assert auditoria.historico_do_item("categoria_de_documento", outra.id) == []
