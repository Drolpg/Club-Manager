"""O pedido de relatório já gravado não vira erro com a fila fora do ar, e a rotina o encerra (ADR-006)."""

from datetime import timedelta
from unittest import mock

import pytest
from django.db import transaction
from kombu.exceptions import OperationalError

from kernel import fila
from relatorios import tasks
from relatorios.domain.pedido import SituacaoDoPedido
from relatorios.models import PedidoDeRelatorio
from relatorios.services import pedidos, rotina_diaria
from relatorios.tests import apoio_pedidos
from tests import apoio

pytestmark = pytest.mark.django_db(transaction=True)


def test_o_pedido_responde_202_e_a_rotina_o_da_como_falha(caplog: pytest.LogCaptureFixture) -> None:
    gestor = apoio.criar_diretor("gestor.da.fila")
    apoio.dar_cargo(gestor)
    cliente = apoio.cliente_de(gestor)
    corpo = {"tipo": apoio_pedidos.TIPO, "formato": "PDF", "parametros": apoio_pedidos.MES}

    with (
        apoio_pedidos.tipos_de_teste(),
        mock.patch.object(tasks.gerar_relatorio, "delay", side_effect=OperationalError("fila fora do ar")),
    ):
        resposta = cliente.post("/api/v1/relatorios/pedidos/", corpo, format="json")
        assert resposta.status_code == 202, resposta.content
        assert "fila fora do ar" in caplog.text
        assert gestor.email not in caplog.text
        pedido = PedidoDeRelatorio.objects.get()
        assert pedido.situacao == SituacaoDoPedido.NA_FILA

        rotina_diaria.executar(pedido.pedido_em + timedelta(hours=1, minutes=1))

    pedido.refresh_from_db()
    assert pedido.situacao == SituacaoDoPedido.FALHOU


def test_o_relatorio_e_tentado_mesmo_depois_de_outra_tarefa_falhar() -> None:
    """Ninguém repõe a geração: ela não pode ser pulada porque a fila já falhou na mesma transação."""
    gestor = apoio.criar_diretor("gestor.da.fila")
    apoio.dar_cargo(gestor)
    fora_do_ar = OperationalError("fila fora do ar")
    outra = mock.Mock(**{"delay.side_effect": fora_do_ar})
    outra.name = "outra.tarefa"

    with (
        apoio_pedidos.tipos_de_teste(),
        mock.patch.object(tasks.gerar_relatorio, "delay", side_effect=fora_do_ar) as delay,
        transaction.atomic(),
    ):
        fila.agendar(outra, "1")
        pedido = pedidos.pedir(
            gestor.id, tipo=apoio_pedidos.TIPO, formato="PDF", parametros=dict(apoio_pedidos.MES)
        )

    outra.delay.assert_called_once_with("1")
    delay.assert_called_once_with(str(pedido.id))
