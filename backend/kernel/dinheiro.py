"""O value object `Dinheiro`, usado por `aprovacoes`, `financeiro` e `eventos` (technical-spec do motor).

Decimal com duas casas, não negativo. Recusa ponto flutuante e não arredonda: um valor com mais de duas casas
é erro de quem o montou, e não algo a corrigir em silêncio. No banco, `DecimalField(max_digits=12,
decimal_places=2)`; na API, texto.
"""

import re
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

_CENTAVO = Decimal("0.01")
# O maior valor que cabe na coluna. Cada campo da API já para aqui; a soma de vários, não.
QUANTIA_MAXIMA = Decimal("9999999999.99")
MENSAGEM_DA_SOMA = "A soma passa do limite de R$ 9.999.999.999,99."
# A forma que o campo decimal das entradas aceita: até dez dígitos inteiros e duas casas escritas. "1e3" e
# "1_500", que o `Decimal()` também lê, ficam de fora.
_DIGITADO = re.compile(r"[+-]?(0*\d{1,10}(\.\d{0,2})?|\.\d{1,2})", re.ASCII)


def _como_decimal(valor: object) -> Decimal:
    # `bool` é subclasse de `int` e `float` perde centavos: os dois são recusados antes de virar Decimal.
    if isinstance(valor, bool | float) or not isinstance(valor, Decimal | int | str):
        raise TypeError(f"Dinheiro aceita Decimal, int ou texto, não {type(valor).__name__}.")
    try:
        decimal = Decimal(valor)
    except InvalidOperation:
        raise ValueError(f"Valor em dinheiro inválido: {valor!r}.") from None
    if not decimal.is_finite():
        raise ValueError(f"Valor em dinheiro inválido: {valor!r}.")
    return decimal


@dataclass(frozen=True, order=True, init=False)
class Dinheiro:
    quantia: Decimal

    def __init__(self, valor: Decimal | int | str) -> None:
        decimal = _como_decimal(valor)
        if decimal < 0:
            raise ValueError("Valor em dinheiro não pode ser negativo.")
        com_centavos = decimal.quantize(_CENTAVO)
        if com_centavos != decimal:
            raise ValueError("Valor em dinheiro tem no máximo duas casas decimais.")
        object.__setattr__(self, "quantia", com_centavos)

    def __str__(self) -> str:
        return f"{self.quantia:.2f}"


def dinheiro_digitado(valor: Decimal | int | str) -> Dinheiro:
    """O `Dinheiro` de uma entrada que chega sem campo decimal na API.

    O texto é conferido como foi escrito: o `Dinheiro` sozinho leria "0.500" como 0,50 e "1.5000" como 1,50.
    """
    if isinstance(valor, str) and not _DIGITADO.fullmatch(valor.strip()):
        raise ValueError(f"Valor em dinheiro inválido: {valor!r}.")
    return Dinheiro(valor)
