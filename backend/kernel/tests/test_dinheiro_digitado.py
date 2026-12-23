"""O valor que chega como texto numa entrada sem campo decimal: até duas casas escritas, sem adivinhar."""

import pytest

from kernel.dinheiro import Dinheiro, dinheiro_digitado

MALFORMADOS = ["1.50.00", "15.00,5", "0.500", "1.5000", "1e3", "1_500", "1,2,3", "1,500.00", ".500", ""]


@pytest.mark.parametrize("digitado", MALFORMADOS)
def test_recusa_o_texto_malformado(digitado: str) -> None:
    with pytest.raises(ValueError, match="Valor em dinheiro"):
        dinheiro_digitado(digitado)


@pytest.mark.parametrize(
    ("digitado", "lido"),
    [("150.00", "150.00"), ("10.5", "10.50"), ("1500", "1500.00"), (" 0.50 ", "0.50"), (".5", "0.50")],
)
def test_aceita_o_texto_com_ate_duas_casas(digitado: str, lido: str) -> None:
    assert str(dinheiro_digitado(digitado)) == lido


def test_o_dinheiro_dos_outros_usos_nao_muda() -> None:
    assert str(Dinheiro("1.5000")) == "1.50"
