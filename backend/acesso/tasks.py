"""Tarefas do acesso. Cada uma só chama um serviço (ADR-006) e recebe apenas IDs.

Os serviços são importados dentro de cada tarefa porque eles próprios enfileiram tarefas deste arquivo.
"""

import uuid
from typing import Any

from celery import shared_task

from kernel.correio import FalhaPassageiraNoEnvio

# A primeira execução e mais quatro, com espera crescente: 60 s, 2 min, 4 min e 8 min (com variação), como em
# `notificacoes`. Só para o e-mail que não saiu: outra falha de rede pode vir depois de ele ter saído.
_NOVA_TENTATIVA: dict[str, Any] = {
    "autoretry_for": (FalhaPassageiraNoEnvio,),
    "retry_backoff": 60,
    "retry_backoff_max": 60 * 60,
    "retry_jitter": True,
    "max_retries": 4,
}


@shared_task(name="acesso.enviar_email_de_verificacao", **_NOVA_TENTATIVA)
def enviar_email_de_verificacao(usuario_id: str) -> None:
    from acesso.services import emails

    emails.enviar_verificacao(uuid.UUID(usuario_id))


@shared_task(name="acesso.enviar_email_de_recuperacao", **_NOVA_TENTATIVA)
def enviar_email_de_recuperacao(usuario_id: str) -> None:
    from acesso.services import emails

    emails.enviar_recuperacao(uuid.UUID(usuario_id))


@shared_task(name="acesso.enviar_email_de_nome_corrigido", **_NOVA_TENTATIVA)
def enviar_email_de_nome_corrigido(usuario_id: str) -> None:
    from acesso.services import emails

    emails.avisar_nome_corrigido(uuid.UUID(usuario_id))


@shared_task(name="acesso.enviar_link_da_troca_de_email", **_NOVA_TENTATIVA)
def enviar_link_da_troca_de_email(troca_id: str) -> None:
    from acesso.services import emails

    emails.enviar_link_da_troca(uuid.UUID(troca_id))


@shared_task(name="acesso.enviar_aviso_de_troca_pedida", **_NOVA_TENTATIVA)
def enviar_aviso_de_troca_pedida(troca_id: str) -> None:
    from acesso.services import emails

    emails.avisar_troca_pedida(uuid.UUID(troca_id))


@shared_task(name="acesso.enviar_aviso_de_troca_concluida", **_NOVA_TENTATIVA)
def enviar_aviso_de_troca_concluida(troca_id: str) -> None:
    from acesso.services import emails

    emails.avisar_troca_concluida(uuid.UUID(troca_id))


@shared_task(name="acesso.arrumar_trocas_de_email")
def arrumar_trocas_de_email() -> None:
    """Agendada de hora em hora. Idempotente: vence pedidos, repõe avisos e apaga endereços."""
    from acesso.services import correcao

    correcao.arrumar_trocas_de_email()


@shared_task(name="acesso.encerrar_sessoes_vencidas")
def encerrar_sessoes_vencidas() -> int:
    """Agendada uma vez por dia. Idempotente: só encerra as sessões do aplicativo vencidas e abertas."""
    from acesso.services import sessao_do_aplicativo

    return sessao_do_aplicativo.encerrar_vencidas()


@shared_task(name="acesso.descartar_cadastros_vencidos")
def descartar_cadastros_vencidos() -> int:
    """Agendada de hora em hora. Idempotente: rodar de novo não encontra nada para descartar."""
    from acesso.services import cadastro

    return cadastro.descartar_cadastros_vencidos()
