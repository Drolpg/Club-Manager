"""O dia que o recibo e os avisos mostram é o do clube, e não o de UTC (RF-059, RF-126).

Às 22h de 31/12 no clube, em UTC já é 1º de janeiro: o recibo sairia no ano seguinte ao do extrato, e os
avisos da prestação de contas, um dia depois do que a tela mostra.
"""

from collections.abc import Iterator
from datetime import date

import pytest

from financeiro.models import Saida
from financeiro.services import lancamentos, pagamentos, rotina_diaria
from financeiro.tests.apoio_lancamentos import Livro, local, no_instante

pytestmark = pytest.mark.django_db

VIRADA = local(2026, 12, 31, 22)


@pytest.fixture(autouse=True)
def _relogio_fixo() -> Iterator[None]:
    with no_instante(VIRADA):
        yield


def test_o_recibo_do_pagamento_validado_as_22h_de_31_12_diz_31_12() -> None:
    livro = Livro()
    cobranca = livro.cobranca_paga()

    recibo = pagamentos.emitir_recibo(livro.devedor.id, cobranca.id).content

    assert "Data da validação: 31/12/2026".encode("cp1252") in recibo
    [lancamento] = lancamentos.listar(livro.fin.id).itens
    assert lancamento.realizado_em == date(2026, 12, 31)


@pytest.mark.parametrize(
    ("dia", "lembretes", "vencidas"),
    [
        (date(2027, 1, 4), 0, 0),
        (date(2027, 1, 5), 1, 0),
        (date(2027, 1, 6), 1, 0),
        (date(2027, 1, 7), 1, 1),
    ],
)
def test_os_avisos_da_prestacao_contam_do_dia_do_envio_no_clube(
    dia: date, lembretes: int, vencidas: int
) -> None:
    livro = Livro()
    saida = livro.saida()
    livro.enviar(saida, "300.00")

    resultado = rotina_diaria.executar(dia)

    assert (resultado["prestacoes_lembrete_5_dias"], resultado["prestacoes_aviso_7_dias"]) == (
        lembretes,
        vencidas,
    )
    saida = Saida.objects.get(pk=saida.id)
    assert (saida.lembrete_5_dias_em, saida.aviso_7_dias_em) == (
        dia if lembretes else None,
        dia if vencidas else None,
    )
