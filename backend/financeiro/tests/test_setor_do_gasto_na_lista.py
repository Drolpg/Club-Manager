"""O setor do gasto na lista e na fila de aprovações (RF-044, RF-073, RF-122)."""

import pytest

from financeiro.domain.autorizacao import PERM_GASTOS_APROVAR
from financeiro.tests.conftest import BASE_APROV, BASE_FIN, client, conceder_permissoes, novo_diretor

pytestmark = pytest.mark.django_db


def test_o_gasto_mostra_o_setor_escolhido_no_pedido() -> None:
    solicitante, aprovador = novo_diretor("pede"), novo_diretor("aprova")
    conceder_permissoes(solicitante)
    conceder_permissoes(aprovador, PERM_GASTOS_APROVAR)
    c_solicitante, c_aprovador = client(solicitante), client(aprovador)
    referencias = c_solicitante.get(f"{BASE_FIN}referencias-gastos/").json()
    setor = referencias["setores"][-1]
    pedido = c_solicitante.post(
        f"{BASE_FIN}gastos/",
        {
            "descricao": "Bolas de treino",
            "categoria_id": referencias["categorias_saida"][0]["id"],
            "setor_id": setor["id"],
            "itens": [{"descricao": "Bolas", "valor": "150.00"}],
        },
        format="json",
    )
    assert pedido.status_code == 201, pedido.content

    (na_fila,) = c_aprovador.get(f"{BASE_APROV}fila/").json()
    (na_lista,) = c_solicitante.get(f"{BASE_APROV}solicitacoes/").json()["itens"]

    assert na_fila["id"] == na_lista["id"] == pedido.json()["id"]
    assert na_fila["setor_nome"] == na_lista["setor_nome"] == setor["nome"]
