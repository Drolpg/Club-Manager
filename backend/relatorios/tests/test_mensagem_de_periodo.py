"""A recusa de período fala o formato que a pessoa digita: `dd/mm/aaaa` e `mm/aaaa`.

O formato da API (`AAAA-MM-DD` e `AAAA-MM`) não aparece no texto. O campo e o código do erro não mudam.
"""

from collections.abc import Callable, Mapping
from datetime import date
from typing import Any

import pytest
from rest_framework.test import APIClient

from relatorios.domain.parametros import ParametroInvalido, meses, periodo
from tests import apoio

HOJE = date(2026, 11, 20)
DATA = "Informe uma data válida, no formato dd/mm/aaaa."
MES = "Informe um mês válido, no formato mm/aaaa."

Validar = Callable[[Mapping[str, Any], date], dict[str, str]]


@pytest.mark.parametrize(
    ("validar", "parametros", "campo", "mensagem"),
    [
        (periodo, {"de": "31/02/2026", "ate": "2026-03-01"}, "de", DATA),
        (periodo, {"de": "2026-02-31", "ate": "2026-03-01"}, "de", DATA),
        (periodo, {"de": "2026-02-01", "ate": ""}, "ate", DATA),
        (periodo, {"mes": "novembro"}, "mes", MES),
        (periodo, {"mes": "2026-13"}, "mes", MES),
        (periodo, {}, "de", "Informe o mês (mm/aaaa) ou o período, com início e fim."),
        (meses, {"de": "13/2026", "ate": "2026-11"}, "de", MES),
        (meses, {"de": "2026-10", "ate": "2026-00"}, "ate", MES),
        (meses, {}, "de", "Informe o mês de início e o de fim (mm/aaaa)."),
    ],
)
def test_relatorio(validar: Validar, parametros: dict[str, str], campo: str, mensagem: str) -> None:
    with pytest.raises(ParametroInvalido) as erro:
        validar(parametros, HOJE)

    assert (erro.value.campo, erro.value.mensagem) == (campo, mensagem)


@pytest.mark.django_db
def test_dashboard() -> None:
    diretor = apoio.criar_diretor("periodo.dash")
    apoio.dar_cargo(diretor)
    cliente = APIClient()
    cliente.force_authenticate(diretor)

    resposta = cliente.get("/api/v1/relatorios/dashboard/", {"mes": "novembro"})

    assert resposta.status_code == 400
    erro = resposta.json()["error"]
    assert (erro["code"], erro["details"]) == ("VALIDATION_ERROR", {"mes": [MES]})
