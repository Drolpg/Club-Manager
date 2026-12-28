"""Uma data que o sistema não usa é recusada ou não acha nada, e nunca vira erro interno (RNF-01)."""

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
LISTAS = [
    "eventos/",
    "financeiro/lancamentos/",
    "financeiro/cobrancas/",
    "financeiro/entradas/",
    "financeiro/entradas/resumo/",
    "financeiro/saidas/",
]
Validar = Callable[[Mapping[str, Any], date], dict[str, str]]


@pytest.fixture
def cliente() -> APIClient:
    pessoa = apoio.criar_diretor("datas.extremas")
    apoio.dar_cargo(pessoa)
    cliente = APIClient(raise_request_exception=False)
    cliente.force_authenticate(pessoa)
    return cliente


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("rota", "campo", "valor", "mensagem"),
    [
        ("eventos/calendario/", "mes", "9999-12", MES),
        ("eventos/calendario/", "mes", "0001-01", MES),
        ("eventos/calendario/", "mes", "2101-01", MES),
        ("eventos/", "ate", "9999-12-31", DATA),
        ("eventos/", "de", "0001-01-01", DATA),
        ("relatorios/dashboard/", "mes", "0000-01", MES),
        ("relatorios/dashboard/", "mes", "0001-01", MES),
    ],
)
def test_a_consulta_com_o_ano_extremo_e_recusada(
    cliente: APIClient, rota: str, campo: str, valor: str, mensagem: str
) -> None:
    resposta = cliente.get(f"/api/v1/{rota}", {campo: valor})

    assert resposta.status_code == 400, resposta.content
    detalhes = resposta.json()["error"]["details"]
    assert list(detalhes) == [campo]
    assert mensagem in str(detalhes[campo])


@pytest.mark.django_db
@pytest.mark.parametrize("dia", ["9999-12-31", "0001-01-01"])
@pytest.mark.parametrize("rota", LISTAS)
def test_nenhuma_lista_com_periodo_da_erro_interno(cliente: APIClient, rota: str, dia: str) -> None:
    for campo in ("de", "ate"):
        assert cliente.get(f"/api/v1/{rota}", {campo: dia}).status_code in (200, 400), campo


@pytest.mark.django_db
@pytest.mark.parametrize("valor", ["31/12/2026", "2026-02-31", "ontem"])
@pytest.mark.parametrize("rota", LISTAS)
def test_a_recusa_do_filtro_nao_cita_o_formato_interno(cliente: APIClient, rota: str, valor: str) -> None:
    for campo in ("de", "ate"):
        resposta = cliente.get(f"/api/v1/{rota}", {campo: valor})

        assert resposta.status_code == 400, resposta.content
        [recusa] = resposta.json()["error"]["details"][campo]
        assert recusa["message"].startswith("Informe uma data válida"), recusa
        assert "YYYY" not in recusa["message"]


@pytest.mark.parametrize(
    ("validar", "parametros", "campo", "mensagem"),
    [
        (periodo, {"mes": "0000-01"}, "mes", MES),
        (periodo, {"mes": "1999-12"}, "mes", MES),
        (periodo, {"de": "2026-01-01", "ate": "9999-12-31"}, "ate", DATA),
        (periodo, {"de": "0001-01-01", "ate": "2026-01-01"}, "de", DATA),
        (meses, {"de": "0000-01", "ate": "2026-11"}, "de", MES),
        (meses, {"de": "2026-10", "ate": "9999-12"}, "ate", MES),
    ],
)
def test_o_relatorio_recusa_o_ano_extremo(
    validar: Validar, parametros: dict[str, str], campo: str, mensagem: str
) -> None:
    with pytest.raises(ParametroInvalido) as recusa:
        validar(parametros, HOJE)

    assert (recusa.value.campo, recusa.value.mensagem) == (campo, mensagem)


def test_de_2000_a_2100_continua_aceito() -> None:
    assert periodo({"de": "2000-01-01", "ate": "2100-12-31"}, HOJE)["ate"] == "2100-12-31"
