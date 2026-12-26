"""Repetir um pedido de relatório com a mesma chave (ADR-030): o 409 do limite não prende a chave."""

import uuid
from collections.abc import Iterator
from typing import Any

import pytest
from rest_framework.test import APIClient

from relatorios.domain.pedido import MAXIMO_EM_ANDAMENTO, SituacaoDoPedido
from relatorios.models import PedidoDeRelatorio
from relatorios.tests.apoio_pedidos import MES, TIPO, na_fila, tipos_de_teste
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

PEDIDOS = "/api/v1/relatorios/pedidos/"


@pytest.fixture(autouse=True)
def _tipos() -> Iterator[None]:
    with tipos_de_teste():
        yield


@pytest.fixture
def gestor(diretor: Usuario) -> Usuario:
    apoio.dar_cargo(diretor)
    return diretor


def _pedir(usuario: Usuario, chave: str) -> Any:
    cliente = APIClient()
    cliente.force_authenticate(usuario)
    corpo = {"tipo": TIPO, "formato": "PDF", "parametros": MES}
    return cliente.post(PEDIDOS, corpo, format="json", headers={"Idempotency-Key": chave})


def test_o_pedido_recusado_pelo_limite_vale_quando_outro_termina(gestor: Usuario) -> None:
    chave = str(uuid.uuid4())
    em_andamento = [na_fila(gestor) for _ in range(MAXIMO_EM_ANDAMENTO)]

    recusa = _pedir(gestor, chave)
    assert (recusa.status_code, recusa.json()["error"]["code"]) == (409, "PEDIDOS_EM_ANDAMENTO")

    PedidoDeRelatorio.objects.filter(pk=em_andamento[0].pk).update(situacao=SituacaoDoPedido.FALHOU)
    aceito = _pedir(gestor, chave)
    assert aceito.status_code == 202, aceito.content
    assert _pedir(gestor, chave).json() == aceito.json()
    assert PedidoDeRelatorio.objects.count() == MAXIMO_EM_ANDAMENTO + 1
