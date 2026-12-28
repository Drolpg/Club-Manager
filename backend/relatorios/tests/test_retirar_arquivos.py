"""Depois da anonimização, o arquivo de relatório que pode ter o nome da pessoa sai (RF-180)."""

import logging
import uuid
from collections.abc import Iterator
from datetime import timedelta
from typing import Any
from unittest import mock

import pytest
from django.core.files.storage import default_storage
from django.db import transaction
from kombu.exceptions import OperationalError

from acesso import public as acesso
from auditoria import public as auditoria
from kernel import events
from relatorios import tasks
from relatorios.domain.pedido import SituacaoDoPedido
from relatorios.models import PedidoDeRelatorio
from relatorios.services import geracao, pedidos, rotina_diaria
from relatorios.tests import apoio_pedidos
from relatorios.tests.apoio_pedidos import caixa, em, local, na_fila
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

AGORA = local(2026, 11, 20, 10, 0)
FALHOU = "relatorios.falhou"


@pytest.fixture(autouse=True)
def _ambiente() -> Iterator[None]:
    with apoio_pedidos.tipos_de_teste(), em(AGORA):
        yield
    try:
        nomes = default_storage.listdir("relatorios")[1]
    except FileNotFoundError:
        return
    for nome in nomes:
        default_storage.delete(f"relatorios/{nome}")


@pytest.fixture
def gestor(diretor: Usuario) -> Usuario:
    apoio.dar_cargo(diretor)
    return diretor


def _pronto(gestor: Usuario) -> PedidoDeRelatorio:
    pedido = na_fila(gestor)
    geracao.gerar(pedido.id)
    pedido.refresh_from_db()
    assert pedido.situacao == SituacaoDoPedido.PRONTO
    return pedido


def _anonimizado() -> None:
    events.publish(acesso.UsuarioAnonimizado(usuario_id=uuid.uuid7()))


def test_o_relatorio_pronto_expira_e_o_arquivo_sai(gestor: Usuario) -> None:
    pedido = _pronto(gestor)

    contagem = tasks.retirar_arquivos()

    pedido.refresh_from_db()
    assert (pedido.situacao, pedido.expirado_em) == (SituacaoDoPedido.EXPIRADO, AGORA)
    assert not default_storage.exists(pedido.arquivo_chave)
    assert contagem == {"expirados": 1, "parados": 0, "erros": 0}
    acoes = [r.acao for r in auditoria.historico_do_item(pedidos.ITEM_TIPO, pedido.id)]
    assert "RELATORIO_EXPIRADO" in acoes


def test_o_que_esta_sendo_gerado_falha_com_o_motivo_e_avisa(
    gestor: Usuario, django_capture_on_commit_callbacks: Any
) -> None:
    pedido = na_fila(gestor)
    pedidos.iniciar_geracao(pedido.id)

    tasks.retirar_arquivos()

    pedido.refresh_from_db()
    assert (pedido.situacao, pedido.codigo_da_falha) == (SituacaoDoPedido.FALHOU, "CADASTRO_ALTERADO")
    assert len(caixa(gestor, FALHOU)) == 1


def test_a_geracao_que_termina_depois_nao_deixa_arquivo(gestor: Usuario) -> None:
    pedido = na_fila(gestor)
    escrever = geracao._escrever

    def _com_a_retirada_no_meio(*args: Any) -> tuple[bytes, str]:
        """Os dados já foram lidos, com o nome antigo, quando a conta é anonimizada."""
        tasks.retirar_arquivos()
        return escrever(*args)

    with mock.patch.object(geracao, "_escrever", side_effect=_com_a_retirada_no_meio):
        geracao.gerar(pedido.id)

    pedido.refresh_from_db()
    assert (pedido.situacao, pedido.codigo_da_falha) == (SituacaoDoPedido.FALHOU, "CADASTRO_ALTERADO")
    assert not default_storage.exists(f"relatorios/{pedido.id}.pdf")


def test_o_que_fica_pronto_durante_a_retirada_tambem_sai(gestor: Usuario) -> None:
    """A geração conclui entre a retirada achar o pedido e o travar: já não falha, e tem de expirar."""
    pedido = na_fila(gestor)
    falhar = pedidos.falhar

    def _concluiu_antes(pedido_id: uuid.UUID, codigo: str) -> PedidoDeRelatorio | None:
        PedidoDeRelatorio.objects.filter(id=pedido_id).update(situacao=SituacaoDoPedido.NA_FILA)
        geracao.gerar(pedido_id)
        return falhar(pedido_id, codigo)

    pedidos.iniciar_geracao(pedido.id)
    with mock.patch.object(pedidos, "falhar", side_effect=_concluiu_antes):
        tasks.retirar_arquivos()

    pedido.refresh_from_db()
    assert pedido.situacao == SituacaoDoPedido.EXPIRADO
    assert not default_storage.exists(pedido.arquivo_chave)


def test_o_que_espera_na_fila_continua(gestor: Usuario) -> None:
    pedido = na_fila(gestor)

    tasks.retirar_arquivos()

    pedido.refresh_from_db()
    assert pedido.situacao == SituacaoDoPedido.NA_FILA


def test_rodar_de_novo_nao_muda_nada(gestor: Usuario) -> None:
    pedido = _pronto(gestor)
    tasks.retirar_arquivos()
    antes = PedidoDeRelatorio.objects.filter(id=pedido.id).values().get()

    with em(AGORA + timedelta(hours=1)):
        assert tasks.retirar_arquivos() == {"expirados": 0, "parados": 0, "erros": 0}

    assert PedidoDeRelatorio.objects.filter(id=pedido.id).values().get() == antes


def test_o_erro_num_arquivo_nao_impede_os_outros(gestor: Usuario) -> None:
    primeiro, segundo = _pronto(gestor), _pronto(gestor)
    apagar = rotina_diaria._apagar_arquivo

    def _um_falha(chave: str) -> None:
        if chave == primeiro.arquivo_chave:
            raise OSError("armazenamento fora do ar")
        apagar(chave)

    with mock.patch.object(rotina_diaria, "_apagar_arquivo", side_effect=_um_falha):
        contagem = tasks.retirar_arquivos()

    assert contagem == {"expirados": 1, "parados": 0, "erros": 1}
    primeiro.refresh_from_db()
    segundo.refresh_from_db()
    # O que não pôde ser apagado continua pronto, e a rotina diária ainda o tira no prazo dele.
    assert primeiro.situacao == SituacaoDoPedido.PRONTO
    assert segundo.situacao == SituacaoDoPedido.EXPIRADO


def test_a_tarefa_so_entra_na_fila_depois_do_commit_e_sem_dado_nenhum(
    django_capture_on_commit_callbacks: Any,
) -> None:
    with mock.patch.object(tasks.retirar_arquivos, "delay") as delay:
        with django_capture_on_commit_callbacks(execute=True):
            _anonimizado()
            delay.assert_not_called()
        delay.assert_called_once_with()


def test_se_a_anonimizacao_se_desfaz_nada_entra_na_fila(django_capture_on_commit_callbacks: Any) -> None:
    with (
        mock.patch.object(tasks.retirar_arquivos, "delay") as delay,
        django_capture_on_commit_callbacks(execute=True),
        transaction.atomic(),
    ):
        _anonimizado()
        transaction.set_rollback(True)

    delay.assert_not_called()


def test_com_a_fila_fora_do_ar_a_anonimizacao_continua_valendo(
    django_capture_on_commit_callbacks: Any, caplog: pytest.LogCaptureFixture
) -> None:
    with (
        mock.patch.object(tasks.retirar_arquivos, "delay", side_effect=OperationalError("sem fila")),
        caplog.at_level(logging.ERROR),
        django_capture_on_commit_callbacks(execute=True),
    ):
        _anonimizado()

    assert "relatorios.retirar_arquivos" in caplog.text
