"""Tarefas agendadas do módulo financeiro. Cada tarefa só chama um serviço (ADR-006)."""

from celery import shared_task


@shared_task(name="financeiro.processar_rotina_diaria")
def processar_rotina_diaria() -> dict[str, int]:
    """Agendada três vezes de manhã. Idempotente: a passada seguinte só faz o que faltou."""
    from django.utils import timezone

    from financeiro.services import rotina_diaria

    return rotina_diaria.executar(timezone.localdate())
