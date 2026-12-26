"""Proporção em milésimos para os gráficos do painel (RF-168, RNF-16)."""

from decimal import ROUND_HALF_UP, Decimal

TOTAL = 1000


def repartir(primeira: Decimal, segunda: Decimal) -> tuple[int, int] | None:
    """As duas partes em milésimos; None sem o que repartir ou com parte negativa."""
    if primeira < 0 or segunda < 0 or primeira + segunda == 0:
        return None
    parte = int((primeira * TOTAL / (primeira + segunda)).quantize(Decimal(1), ROUND_HALF_UP))
    return parte, TOTAL - parte
