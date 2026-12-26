"""De hora em hora, encerra o pedido que a fila perdeu e o que parou de gerar (RF-111, RNF-10).

A fila entrega na ordem: o pedido que entrou antes da própria tarefa, e continua na fila quando ela roda, foi
perdido. O que entrou depois dela ainda espera a vez.
"""

from collections.abc import Iterator
from datetime import datetime, timedelta
from typing import Any

import pytest
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage

from relatorios import tasks
from relatorios.domain.pedido import SituacaoDoPedido
from relatorios.models import PedidoDeRelatorio
from relatorios.services import geracao, pedidos
from relatorios.tests import apoio_pedidos
from relatorios.tests.apoio_pedidos import caixa, em, local, na_fila
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

AGORA = local(2026, 11, 27, 14, 20)
HORA = timedelta(hours=1)
MINUTO = timedelta(minutes=1)
TAREFAS = [
    pytest.param(tasks.encerrar_pedidos_presos, id="de hora em hora"),
    pytest.param(tasks.processar_rotina_diaria, id="diária"),
]


@pytest.fixture(autouse=True)
def _tipos() -> Iterator[None]:
    with apoio_pedidos.tipos_de_teste():
        yield


@pytest.fixture
def gestor(diretor: Usuario) -> Usuario:
    apoio.dar_cargo(diretor)
    return diretor


def _pedido(gestor: Usuario, instante: datetime, *, gerando: bool = False) -> PedidoDeRelatorio:
    with em(instante):
        pedido = na_fila(gestor)
        if gerando:
            pedidos.iniciar_geracao(pedido.id)
    return pedido


def _rodar(tarefa: Any, *, entrou: datetime, rodou: datetime) -> None:
    """Entrega à tarefa os cabeçalhos com que ela entrou na fila, como o worker faz."""
    with em(rodou):
        tarefa.apply(headers={tasks.ENTROU_NA_FILA_EM: entrou.isoformat()}, throw=True)


def _situacao(pedido: PedidoDeRelatorio) -> str:
    pedido.refresh_from_db()
    return pedido.situacao


@pytest.mark.parametrize("tarefa", TAREFAS)
def test_o_pedido_legitimo_que_espera_ha_horas_numa_fila_lenta_continua_na_fila(
    gestor: Usuario, tarefa: Any
) -> None:
    perdido = _pedido(gestor, AGORA - HORA - MINUTO)
    esperando = _pedido(gestor, AGORA + MINUTO)

    _rodar(tarefa, entrou=AGORA, rodou=AGORA + 5 * HORA)

    assert _situacao(perdido) == SituacaoDoPedido.FALHOU
    assert _situacao(esperando) == SituacaoDoPedido.NA_FILA
    assert len(caixa(gestor, "relatorios.falhou")) == 1

    with em(AGORA + 5 * HORA + MINUTO):
        geracao.gerar(esperando.id)
    assert _situacao(esperando) == SituacaoDoPedido.PRONTO


def test_o_que_parou_de_gerar_falha_e_o_que_ainda_gera_nao(gestor: Usuario) -> None:
    parado = _pedido(gestor, AGORA - HORA - MINUTO, gerando=True)
    gerando = _pedido(gestor, AGORA - HORA + MINUTO, gerando=True)

    _rodar(tasks.encerrar_pedidos_presos, entrou=AGORA, rodou=AGORA)
    _rodar(tasks.encerrar_pedidos_presos, entrou=AGORA, rodou=AGORA)

    assert (_situacao(parado), parado.codigo_da_falha) == (SituacaoDoPedido.FALHOU, "PARADO")
    assert _situacao(gerando) == SituacaoDoPedido.GERANDO
    assert len(caixa(gestor, "relatorios.falhou")) == 1


def test_o_resto_da_rotina_continua_diario(gestor: Usuario) -> None:
    with em(AGORA - timedelta(days=8)):
        vencido = na_fila(gestor)
        geracao.gerar(vencido.id)
    falho = _pedido(gestor, AGORA - 2 * HORA, gerando=True)
    pedidos.falhar(falho.id, "PARADO")
    sem_dono = f"relatorios/{falho.id}.pdf"
    default_storage.save(sem_dono, ContentFile(b"%PDF-1.4"))

    _rodar(tasks.encerrar_pedidos_presos, entrou=AGORA, rodou=AGORA)

    assert _situacao(vencido) == SituacaoDoPedido.PRONTO
    assert default_storage.exists(vencido.arquivo_chave)
    assert default_storage.exists(sem_dono)

    _rodar(tasks.processar_rotina_diaria, entrou=AGORA, rodou=AGORA)

    assert _situacao(vencido) == SituacaoDoPedido.EXPIRADO
    assert not default_storage.exists(sem_dono)


@pytest.mark.parametrize("tarefa", TAREFAS)
def test_agendar_leva_a_hora_em_que_a_tarefa_entrou_na_fila(gestor: Usuario, tarefa: Any) -> None:
    """Pelo `apply_async`, que é por onde o agendador publica."""
    perdido = _pedido(gestor, AGORA - HORA - MINUTO)
    recente = _pedido(gestor, AGORA - HORA + MINUTO)

    with em(AGORA):
        tarefa.apply_async(headers={"celery_beat_task": True})

    assert _situacao(perdido) == SituacaoDoPedido.FALHOU
    assert _situacao(recente) == SituacaoDoPedido.NA_FILA


def test_a_tarefa_esta_na_agenda_de_hora_em_hora() -> None:
    entrada: dict[str, Any] = settings.CELERY_BEAT_SCHEDULE["relatorios.encerrar_pedidos_presos"]
    assert entrada["task"] == tasks.encerrar_pedidos_presos.name
    assert entrada["schedule"].minute == {20}
    assert len(entrada["schedule"].hour) == 24
