"""Tarefas do Celery de `relatorios`: cada uma só chama um serviço do módulo (ADR-006).

Recebem só o ID do pedido, nunca token nem dado. Sem `retry` automático: a falha vira `FALHOU` com aviso, e
repetir é decisão de quem pediu (D3).
"""

import uuid
from datetime import datetime
from typing import Any

from celery import Task, shared_task

ENTROU_NA_FILA_EM = "entrou_na_fila_em"

# Em segundos. O worker é um só: um relatório sem fim pararia o e-mail, o push e as rotinas. No primeiro
# limite a geração é interrompida e vira falha com aviso; no segundo, se ela não parou, o worker encerra o
# processo, e a tarefa de hora em hora dá o pedido como falha.
TEMPO_DA_GERACAO = 10 * 60
TEMPO_ATE_ENCERRAR = 11 * 60


class _TarefaQueSabeQuandoEntrou(Task):  # type: ignore[misc]
    """Leva no cabeçalho a hora em que entrou na fila.

    A fila é uma só e entrega na ordem: quando esta tarefa roda, todo pedido que entrou antes dela já foi
    entregue. O que ainda está em `NA_FILA` foi perdido; o que entrou depois ainda espera a vez, por mais que
    demore. Por isso o prazo dos presos conta desta hora, e não da hora em que a tarefa roda.
    """

    def apply_async(self, args: Any = None, kwargs: Any = None, **opcoes: Any) -> Any:
        from django.utils import timezone

        cabecalhos = {**(opcoes.pop("headers", None) or {}), ENTROU_NA_FILA_EM: timezone.now().isoformat()}
        return super().apply_async(args, kwargs, headers=cabecalhos, **opcoes)

    def entrou_na_fila_em(self) -> datetime:
        """Chamada direto, sem passar pela fila, é a hora atual."""
        from django.utils import timezone

        entrou = (self.request.headers or {}).get(ENTROU_NA_FILA_EM)
        return datetime.fromisoformat(entrou) if entrou else timezone.now()


@shared_task(
    name="relatorios.gerar_relatorio", soft_time_limit=TEMPO_DA_GERACAO, time_limit=TEMPO_ATE_ENCERRAR
)
def gerar_relatorio(pedido_id: str) -> None:
    from relatorios.services import geracao

    geracao.gerar(uuid.UUID(pedido_id))


@shared_task(name="relatorios.retirar_arquivos")
def retirar_arquivos() -> dict[str, int]:
    """Depois de uma anonimização: os arquivos gerados antes dela saem. Idempotente."""
    from relatorios.services import rotina_diaria

    return rotina_diaria.retirar_todos()


@shared_task(name="relatorios.encerrar_pedidos_presos", base=_TarefaQueSabeQuandoEntrou, bind=True)
def encerrar_pedidos_presos(self: Any) -> dict[str, int]:
    """De hora em hora: dá como falha o pedido que a fila perdeu e o que parou de gerar. Idempotente."""
    from relatorios.services import rotina_diaria

    return rotina_diaria.encerrar_presos(self.entrou_na_fila_em())


@shared_task(name="relatorios.processar_rotina_diaria", base=_TarefaQueSabeQuandoEntrou, bind=True)
def processar_rotina_diaria(self: Any) -> dict[str, int]:
    """Uma vez por dia, às 03h00: expira os arquivos e dá como falha o que parou (D8). Idempotente."""
    from relatorios.services import rotina_diaria

    return rotina_diaria.executar(self.entrou_na_fila_em())
