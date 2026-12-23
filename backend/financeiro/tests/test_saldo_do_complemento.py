"""O envio de um complemento não usa o saldo de outro ainda não enviado (INV-SAI-02)."""

from decimal import Decimal

import pytest
from django.utils import timezone

from financeiro.models import Complemento
from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import erro

pytestmark = pytest.mark.django_db


def test_com_dois_aprovados_o_envio_de_um_se_limita_ao_valor_dele() -> None:
    cenario = Cenario()
    segundo = cenario.complemento("20.00", decisao="recusar")
    primeiro = cenario.complemento("30.00", decisao="aprovar")
    # Dois aprovados ao mesmo tempo só existem em dado antigo: por isso o segundo é gravado direto.
    Complemento.objects.filter(pk=segundo.pk).update(situacao="APROVADO", aprovado_em=timezone.now())

    assert erro(cenario.enviar(primeiro, "50.00")) == (422, "VALOR_ACIMA_DO_APROVADO")
    assert cenario.enviar(primeiro, "30.00").status_code == 201

    Complemento.objects.filter(pk=segundo.pk).update(situacao="CANCELADO")
    assert cenario.saida.total_enviado() == Decimal("130.00")
    assert cenario.saida.total_enviado() <= cenario.saida.valor_aprovado_total()


def test_a_sobra_do_envio_inicial_continua_disponivel_para_o_complemento() -> None:
    cenario = Cenario(enviado="90.00")
    comp = cenario.complemento("30.00", decisao="aprovar")

    assert erro(cenario.enviar(comp, "40.01")) == (422, "VALOR_ACIMA_DO_APROVADO")
    assert cenario.enviar(comp, "40.00").status_code == 201
    assert cenario.saida.total_enviado() == cenario.saida.valor_aprovado_total()
