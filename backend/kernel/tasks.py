"""Tarefas do Celery do `kernel`: cada uma só chama uma função do módulo (ADR-006)."""

from celery import shared_task


@shared_task(name="kernel.apagar_chaves_vencidas")
def apagar_chaves_vencidas() -> int:
    """Agendada de hora em hora. Idempotente: rodar de novo não encontra nada para apagar."""
    from django.utils import timezone

    from kernel import idempotencia

    return idempotencia.apagar_vencidas(timezone.now())
