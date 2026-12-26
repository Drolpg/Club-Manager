"""O pedido que a fila perdeu vira falha pela rotina, avisa quem pediu e libera o limite (RNF-10)."""

import uuid
from collections.abc import Iterator
from datetime import timedelta
from unittest import mock

import pytest
from django.core.files.storage import default_storage

from kernel.errors import BusinessError
from relatorios.domain.pedido import SituacaoDoPedido
from relatorios.models import PedidoDeRelatorio
from relatorios.services import geracao, pedidos, rotina_diaria
from relatorios.tests import apoio_pedidos
from relatorios.tests.apoio_pedidos import caixa, em, local, na_fila
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

AGORA = local(2026, 11, 27, 3, 0)
ESQUECIDO = AGORA - timedelta(hours=1, minutes=1)


@pytest.fixture(autouse=True)
def _tipos() -> Iterator[None]:
    with apoio_pedidos.tipos_de_teste():
        yield


@pytest.fixture
def gestor(diretor: Usuario) -> Usuario:
    apoio.dar_cargo(diretor)
    return diretor


def _rodar() -> dict[str, int]:
    with em(AGORA):
        return rotina_diaria.executar(AGORA)


def test_na_fila_ha_mais_de_uma_hora_vira_falha_com_o_mesmo_aviso(gestor: Usuario) -> None:
    with em(ESQUECIDO):
        pedido = na_fila(gestor)

    contagem = _rodar()

    pedido.refresh_from_db()
    assert (pedido.situacao, pedido.codigo_da_falha) == (SituacaoDoPedido.FALHOU, "PARADO")
    assert pedido.concluido_em == AGORA
    [aviso] = caixa(gestor, "relatorios.falhou")
    assert aviso["titulo"] == "Não foi possível gerar o relatório"
    assert contagem == {"expirados": 0, "parados": 1, "erros": 0}
    assert _rodar()["parados"] == 0
    assert len(caixa(gestor, "relatorios.falhou")) == 1


def test_na_fila_ha_menos_de_uma_hora_nao_muda(gestor: Usuario) -> None:
    with em(AGORA - timedelta(minutes=59)):
        pedido = na_fila(gestor)

    _rodar()

    pedido.refresh_from_db()
    assert pedido.situacao == SituacaoDoPedido.NA_FILA
    assert caixa(gestor, "relatorios.falhou") == []


def test_a_falha_libera_o_limite_de_pedidos(gestor: Usuario) -> None:
    with em(ESQUECIDO):
        for _ in range(3):
            na_fila(gestor)
        with pytest.raises(BusinessError) as erro:
            na_fila(gestor)
    assert erro.value.status == 409

    _rodar()

    with em(AGORA):
        assert na_fila(gestor).situacao == SituacaoDoPedido.NA_FILA


def test_a_tarefa_que_chega_depois_nao_revive_o_pedido(gestor: Usuario) -> None:
    with em(ESQUECIDO):
        pedido = na_fila(gestor)
    _rodar()

    with em(AGORA + timedelta(minutes=5)):
        geracao.gerar(pedido.id)

    pedido.refresh_from_db()
    assert (pedido.situacao, pedido.arquivo_chave) == (SituacaoDoPedido.FALHOU, "")
    assert not default_storage.exists(f"relatorios/{pedido.id}.pdf")
    assert caixa(gestor, "relatorios.pronto") == []


def test_o_que_comecou_a_gerar_depois_da_consulta_da_rotina_nao_e_derrubado(gestor: Usuario) -> None:
    """A rotina lista os esquecidos, e o worker pega um deles antes de ela chegar nele."""
    with em(ESQUECIDO):
        primeiro = na_fila(gestor)
        segundo = na_fila(gestor)
    falhar = pedidos.falhar

    def o_worker_pega_o_outro(pedido_id: uuid.UUID, codigo: str) -> PedidoDeRelatorio | None:
        pedidos.iniciar_geracao(segundo.id if pedido_id == primeiro.id else primeiro.id)
        return falhar(pedido_id, codigo)

    with mock.patch.object(pedidos, "falhar", side_effect=o_worker_pega_o_outro):
        contagem = _rodar()

    assert contagem == {"expirados": 0, "parados": 1, "erros": 0}
    situacoes = PedidoDeRelatorio.objects.values_list("situacao", flat=True)
    assert sorted(situacoes) == [SituacaoDoPedido.FALHOU, SituacaoDoPedido.GERANDO]
