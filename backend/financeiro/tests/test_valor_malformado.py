"""O app manda como foi digitado o valor ambíguo ou malformado, e a API o recusa no campo, sem adivinhar."""

import pytest

from financeiro.http.serializers import NovaCobrancaSerializer


def _erros_do_valor(digitado: str) -> bool:
    serializer = NovaCobrancaSerializer(data={"valor": digitado})
    serializer.is_valid()
    return "valor" in serializer.errors


@pytest.mark.parametrize(
    "digitado",
    [
        "1.50.00",
        "15.00,5",
        "1,2,3",
        "1,500.00",
        "1.500,000",
        "1.5000",
        "0.500",
        "01.500",
        "1500.000",
        "1.500,",
        ".500",
    ],
)
def test_recusa_o_valor_malformado_no_campo(digitado: str) -> None:
    assert _erros_do_valor(digitado)


@pytest.mark.parametrize("digitado", ["150.00", "10.5", "1500", "1234567.89"])
def test_aceita_o_valor_com_ponto_decimal(digitado: str) -> None:
    assert not _erros_do_valor(digitado)
