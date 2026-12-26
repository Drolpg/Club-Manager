"""A soma dos itens ou das parcelas acima do limite de um valor é recusada, sem erro interno (RF-069, 073)."""

from datetime import timedelta
from decimal import Decimal
from typing import Any

import pytest
from django.utils import timezone

from financeiro import tipos
from financeiro.domain.saidas import ErroDeRegraSaida, validar_itens_de_gasto
from financeiro.models import Cobranca
from financeiro.services import rotina_diaria
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.conftest import client, garantir_motivo

pytestmark = pytest.mark.django_db

MAXIMO = "9999999999.99"
ACIMA = "A soma passa do limite de R$ 9.999.999.999,99."


def _itens(*valores: str) -> list[dict[str, str]]:
    return [{"descricao": "Obra", "valor": valor} for valor in valores]


def test_a_soma_dos_itens_vai_ate_o_limite() -> None:
    assert validar_itens_de_gasto(_itens("9999999999.98", "0.01"))[1] == Decimal(MAXIMO)
    with pytest.raises(ErroDeRegraSaida, match="A soma passa do limite") as recusa:
        validar_itens_de_gasto(_itens(MAXIMO, "0.01"))
    assert (recusa.value.codigo, recusa.value.campo) == ("VALIDATION_ERROR", "itens")


def test_o_gasto_tem_ate_100_itens() -> None:
    assert len(validar_itens_de_gasto(_itens(*["1.00"] * 100))[0]) == 100
    with pytest.raises(ErroDeRegraSaida, match="Informe até 100 itens"):
        validar_itens_de_gasto(_itens(*["1.00"] * 101))


def test_pedir_um_gasto_com_a_soma_acima_do_limite_e_recusado() -> None:
    livro = Livro()

    resposta = client(livro.solicitante).post(
        "/api/v1/financeiro/gastos/",
        {
            "descricao": "Obra",
            "categoria_id": str(livro.cat_saida.id),
            "setor_id": str(livro.setor.id),
            "itens": _itens("9000000000.00", "9000000000.00"),
        },
        format="json",
    )

    assert resposta.status_code == 400, resposta.content
    assert resposta.json()["error"]["details"] == {"itens": [ACIMA]}


def _renegociar(livro: Livro, valores: list[str]) -> tuple[Cobranca, Any]:
    cobranca = livro.cobranca()
    rotina_diaria.executar(cobranca.vencimento + timedelta(days=60))
    vencimento = (timezone.localdate() + timedelta(days=30)).isoformat()
    resposta = livro.c_admin.post(
        f"/api/v1/financeiro/cobrancas/{cobranca.id}/renegociar/",
        {
            "motivo_id": garantir_motivo(livro.c_admin, tipos.DECISAO_DIVIDA_DECIDIR),
            "texto": "",
            "parcelas": [{"valor": valor, "vencimento": vencimento} for valor in valores],
        },
        format="json",
    )
    cobranca.refresh_from_db()
    return cobranca, resposta


@pytest.mark.parametrize(
    ("valores", "mensagem"),
    [
        (["9000000000.00", "9000000000.00"], ACIMA),
        (["1.00"] * 61, "Informe até 60 parcelas."),
    ],
    ids=["soma", "quantidade"],
)
def test_renegociar_acima_do_limite_e_recusado_sem_gravar(valores: list[str], mensagem: str) -> None:
    cobranca, resposta = _renegociar(Livro(), valores)

    assert resposta.status_code == 400, resposta.content
    assert resposta.json()["error"]["details"] == {"parcelas": [mensagem]}
    assert cobranca.situacao == "ATRASADA"
    assert Cobranca.objects.count() == 1


def test_renegociar_em_60_parcelas_continua_aceito() -> None:
    cobranca, resposta = _renegociar(Livro(), ["1.00"] * 60)

    assert resposta.status_code == 200, resposta.content
    assert cobranca.situacao == "RENEGOCIADA"
