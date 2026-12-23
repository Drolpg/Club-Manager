"""Regra das datas informadas em pagamentos, entradas, devoluções e envios: nunca no futuro."""

from datetime import date

from django.utils import timezone

from financeiro.erros import erro


def exigir_data_nao_futura(campo: str, data: date) -> None:
    """Recusa, no campo, a data depois de hoje no fuso do clube."""
    if data > timezone.localdate():
        recusa = erro("DATA_FUTURA")
        recusa.details = {campo: [recusa.message]}
        raise recusa
