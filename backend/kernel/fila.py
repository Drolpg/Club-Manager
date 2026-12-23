"""Agendar tarefas do Celery sem que a fila fora do ar vire erro para quem pediu (ADR-006, RNF-10).

A falha ao agendar vai para o log só com o nome da tarefa, nunca com o que ela recebe. Quem repõe o que não
foi agendado é cada módulo: uma varredura, uma rotina ou o próprio usuário, pedindo de novo.
"""

import logging
from typing import Any

from kombu.exceptions import OperationalError

logger = logging.getLogger(__name__)


def agendar_agora(tarefa: Any, *args: str) -> bool:
    """Publica já, fora de transação. Devolve se a fila aceitou."""
    try:
        tarefa.delay(*args)
    except OperationalError:
        logger.exception("A fila não aceitou a tarefa %s", tarefa.name)
        return False
    return True
