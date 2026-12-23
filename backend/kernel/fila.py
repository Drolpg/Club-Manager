"""Agendar tarefas do Celery sem que a fila fora do ar vire erro para quem pediu (ADR-006, RNF-10).

A falha ao agendar vai para o log só com o nome da tarefa, nunca com o que ela recebe. Quem repõe o que não
foi agendado é cada módulo: uma varredura, uma rotina ou o próprio usuário, pedindo de novo.
"""

import logging
import threading
from typing import Any

from django.db import transaction
from kombu.exceptions import OperationalError

logger = logging.getLogger(__name__)


class _Lote:
    """Os agendamentos de uma transação. Cada tentativa com a fila fora custa segundos, e o lote pode ter
    centenas: depois da primeira falha de uma tarefa, as seguintes dela não são tentadas.
    """

    def __init__(self) -> None:
        self.comecou = False
        self.falharam: set[str] = set()


_da_thread = threading.local()


def _lote_atual() -> _Lote:
    lote: _Lote | None = getattr(_da_thread, "lote", None)
    # O que já começou a publicar é de uma transação confirmada; o que foi desfeito não começou, e serve.
    if lote is None or lote.comecou:
        lote = _da_thread.lote = _Lote()
    return lote


def agendar_agora(tarefa: Any, *args: str) -> bool:
    """Publica já, fora de transação. Devolve se a fila aceitou."""
    try:
        tarefa.delay(*args)
    except OperationalError:
        logger.exception("A fila não aceitou a tarefa %s", tarefa.name)
        return False
    return True


def agendar(tarefa: Any, *args: str) -> None:
    """Publica depois do commit. A operação já estará gravada, então nenhuma falha volta para quem pediu."""
    lote = _lote_atual()

    def publicar() -> None:
        lote.comecou = True
        if tarefa.name not in lote.falharam and not agendar_agora(tarefa, *args):
            lote.falharam.add(tarefa.name)

    transaction.on_commit(publicar, robust=True)
