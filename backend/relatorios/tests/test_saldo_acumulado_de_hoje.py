"""O saldo acumulado de hoje no painel (RF-102): não muda com o mês escolhido."""

import pytest

from relatorios.tests.apoio_dashboard import Clube, cliente, local, no_instante

pytestmark = pytest.mark.django_db

ROTA = "/api/v1/relatorios/dashboard/"
ABRIL = local(2026, 4, 10)
MAIO = local(2026, 5, 15)


def test_o_saldo_de_hoje_e_o_mesmo_em_qualquer_mes_escolhido() -> None:
    with no_instante(MAIO):
        clube = Clube()
    with no_instante(ABRIL):
        clube.entrada_validada("200.00", validada_em=ABRIL)
    with no_instante(MAIO):
        clube.entrada_validada("600.00", validada_em=MAIO)
        clube.saida("100.00")
        maio = cliente(clube.fin).get(ROTA).json()
        abril = cliente(clube.fin).get(ROTA, {"mes": "2026-04"}).json()

    assert abril["do_mes"]["saldo_acumulado"] == "200.00"
    assert abril["hoje"]["saldo_acumulado"] == maio["hoje"]["saldo_acumulado"] == "800.00"
    assert maio["do_mes"]["saldo_acumulado"] == "800.00"
    assert (maio["hoje"]["saldo_livre"], maio["hoje"]["comprometido"]) == ("700.00", "100.00")
