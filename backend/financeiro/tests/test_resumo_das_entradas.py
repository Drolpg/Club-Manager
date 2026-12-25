"""O total do alto de Entradas soma as validadas que a lista mostra, com os mesmos filtros (RF-172)."""

import uuid
from datetime import date
from decimal import Decimal
from typing import Any

import pytest
from rest_framework.test import APIClient

from financeiro.models import CategoriaFinanceira, Entrada
from financeiro.services import entradas
from financeiro.tests.apoio_lancamentos import Livro
from tests import apoio

pytestmark = pytest.mark.django_db

ENTRADAS = "/api/v1/financeiro/entradas/"
RESUMO = f"{ENTRADAS}resumo/"


@pytest.fixture
def livro(db: None) -> Livro:
    return Livro()


def _validada(
    livro: Livro, valor: str, origem: str, *, data: date | None = None, categoria_id: uuid.UUID | None = None
) -> None:
    entrada = livro.entrada(valor, origem=origem)
    entradas.validar(livro.validador.id, entrada.id, motivo_id=livro.m_val_e)
    Entrada.objects.filter(pk=entrada.pk).update(
        data=data or entrada.data, categoria_id=categoria_id or entrada.categoria_id
    )


def _resumo(livro: Livro, **filtros: Any) -> tuple[int, str]:
    resposta = livro.c_fin.get(RESUMO, filtros)
    assert resposta.status_code == 200, resposta.content
    corpo = resposta.json()
    return corpo["quantidade"], corpo["total"]


def _somado_na_lista(livro: Livro, **filtros: Any) -> tuple[int, str]:
    resposta = livro.c_fin.get(ENTRADAS, {**filtros, "situacao": "VALIDADA", "limite": 50})
    assert resposta.status_code == 200, resposta.content
    itens = resposta.json()["itens"]
    return len(itens), str(sum((Decimal(i["valor"]) for i in itens), Decimal("0.00")))


def test_o_total_acompanha_a_busca(livro: Livro) -> None:
    _validada(livro, "100.00", "Patrocínio da padaria")
    _validada(livro, "20.50", "PATROCINIO do mercado")
    _validada(livro, "7.00", "Rifa")
    livro.entrada("900.00", origem="Patrocínio ainda em validação")

    assert _resumo(livro, busca="patrocinio") == (2, "120.50")
    assert _resumo(livro, busca="rifa") == (1, "7.00")
    assert _resumo(livro, busca="nada disso") == (0, "0.00")
    assert _resumo(livro, busca="%%") == (0, "0.00")
    assert _resumo(livro) == _resumo(livro, busca="") == (3, "127.50")


def test_a_busca_soma_se_aos_outros_filtros_como_na_lista(livro: Livro) -> None:
    outra = CategoriaFinanceira.objects.filter(natureza="ENTRADA").exclude(pk=livro.cat_entrada.pk)[0]
    _validada(livro, "1.00", "Rifa de março", data=date(2026, 3, 10))
    _validada(livro, "2.00", "Rifa de abril", data=date(2026, 4, 10))
    _validada(livro, "4.00", "Rifa de abril", data=date(2026, 4, 11), categoria_id=outra.id)
    _validada(livro, "8.00", "Bazar de abril", data=date(2026, 4, 12))

    casos: list[tuple[dict[str, Any], tuple[int, str]]] = [
        ({"busca": "rifa"}, (3, "7.00")),
        ({"busca": "rifa", "de": "2026-04-01"}, (2, "6.00")),
        ({"busca": "rifa", "ate": "2026-04-10"}, (2, "3.00")),
        ({"busca": "rifa", "categoria_id": str(outra.id)}, (1, "4.00")),
        ({"busca": "abril", "de": "2026-04-11", "ate": "2026-04-30"}, (2, "12.00")),
    ]
    for filtros, esperado in casos:
        assert _resumo(livro, **filtros) == esperado, filtros
        assert _somado_na_lista(livro, **filtros) == esperado, filtros


@pytest.mark.parametrize("busca", ["a", " a ", "a" * 101])
def test_a_busca_fora_do_tamanho_e_recusada_como_na_lista(livro: Livro, busca: str) -> None:
    do_resumo = livro.c_fin.get(RESUMO, {"busca": busca})
    da_lista = livro.c_fin.get(ENTRADAS, {"busca": busca})

    assert do_resumo.status_code == 400
    assert "busca" in do_resumo.json()["error"]["details"]
    assert do_resumo.json() == da_lista.json()


def test_quem_nao_le_a_gestao_recebe_a_mesma_recusa_com_qualquer_busca(db: None) -> None:
    cliente = APIClient()
    cliente.force_authenticate(apoio.criar_diretor("semcargo.resumo"))

    respostas = [cliente.get(RESUMO, filtros) for filtros in ({}, {"busca": "rifa"}, {"busca": "a"})]

    assert [r.status_code for r in respostas] == [403] * 3
    assert len({r.content for r in respostas}) == 1
