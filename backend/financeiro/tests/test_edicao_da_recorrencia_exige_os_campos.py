"""Editar a recorrência sem um campo não o troca em silêncio pelo valor padrão (RF-050).

A chave, a antecedência e o limite são obrigatórios na edição. O nulo explícito na chave continua sendo a
chave padrão, e a criação continua aceitando a falta dos três.
"""

from typing import Any

import pytest

from financeiro.models import Recorrencia
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.conftest import BASE_FIN, garantir_chave_pix

pytestmark = pytest.mark.django_db

RECORRENCIAS = f"{BASE_FIN}recorrencias/"
OS_TRES = ("chave_pix_id", "antecedencia_dias", "limite_de_inadimplencia")


def _pedido(livro: Livro, chave: str | None) -> dict[str, Any]:
    return {
        "categoria_id": str(livro.cat_mensalidade.id),
        "descricao": "Mensalidade",
        "valor": "200.00",
        "dia_vencimento": 10,
        "mes_vencimento": None,
        "antecedencia_dias": 12,
        "limite_de_inadimplencia": 45,
        "chave_pix_id": chave,
    }


def _criar(livro: Livro, pedido: dict[str, Any]) -> Recorrencia:
    pessoa = {"devedor_id": str(livro.devedor.id), "periodicidade": "MENSAL", "a_partir_de": "2026-03-01"}
    resposta = livro.c_fin.post(RECORRENCIAS, {**pedido, **pessoa}, format="json")
    assert resposta.status_code == 201, resposta.content
    return Recorrencia.objects.get(pk=resposta.json()["id"])


@pytest.mark.parametrize("campo", OS_TRES)
def test_editar_sem_o_campo_e_recusado_e_nada_muda(campo: str) -> None:
    livro = Livro()
    pedido = _pedido(livro, garantir_chave_pix(livro.c_admin, padrao=False))
    recorrencia = _criar(livro, pedido)
    del pedido[campo]
    pedido["valor"] = "999.00"

    resposta = livro.c_fin.post(f"{RECORRENCIAS}{recorrencia.id}/editar/", pedido, format="json")

    assert resposta.status_code == 400, resposta.content
    assert resposta.json()["error"]["code"] == "VALIDATION_ERROR"
    assert set(resposta.json()["error"]["details"]) == {campo}
    depois = Recorrencia.objects.get(pk=recorrencia.pk)
    assert (depois.valor, depois.chave_pix_id) == (recorrencia.valor, recorrencia.chave_pix_id)
    assert (depois.antecedencia_dias, depois.limite_de_inadimplencia) == (12, 45)


def test_editar_com_a_chave_nula_leva_a_chave_padrao() -> None:
    livro = Livro()
    pedido = _pedido(livro, garantir_chave_pix(livro.c_admin, padrao=False))
    recorrencia = _criar(livro, pedido)
    pedido["chave_pix_id"] = None

    resposta = livro.c_fin.post(f"{RECORRENCIAS}{recorrencia.id}/editar/", pedido, format="json")

    assert resposta.status_code == 200, resposta.content
    assert resposta.json()["chave_pix_id"] == str(livro.pix_id)


def test_criar_sem_os_tres_campos_continua_valendo() -> None:
    livro = Livro()
    pedido = _pedido(livro, None)
    for campo in OS_TRES:
        del pedido[campo]

    recorrencia = _criar(livro, pedido)

    assert recorrencia.chave_pix_id == livro.pix_id
    assert (recorrencia.antecedencia_dias, recorrencia.limite_de_inadimplencia) == (5, 30)
