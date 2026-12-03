"""Prazo sem uso, último uso e limite da sessão do aplicativo (ADR-023; respostas Q1 e Q2 da funcional)."""

import uuid
from collections.abc import Sequence
from datetime import datetime, timedelta

PRAZO_SEM_USO = timedelta(days=30)
LIMITE_DE_SESSOES = 5
# O último uso é gravado no máximo uma vez neste intervalo, para não escrever no banco a cada requisição.
INTERVALO_DO_ULTIMO_USO = timedelta(minutes=5)


def vence_em(ultimo_uso_em: datetime) -> datetime:
    return ultimo_uso_em + PRAZO_SEM_USO


def vale(*, agora: datetime, ultimo_uso_em: datetime, encerrada_em: datetime | None) -> bool:
    """A sessão vale até ser encerrada, ou até o último instante do prazo sem uso."""
    return encerrada_em is None and agora <= vence_em(ultimo_uso_em)


def precisa_gravar_uso(*, agora: datetime, ultimo_uso_em: datetime) -> bool:
    return agora - ultimo_uso_em >= INTERVALO_DO_ULTIMO_USO


def excedentes(
    ativas: Sequence[tuple[uuid.UUID, datetime]], limite: int = LIMITE_DE_SESSOES
) -> list[uuid.UUID]:
    """As sessões válidas que saem para uma nova caber: as de último uso mais antigo; o ID desempata.

    Recebe pares `(id, ultimo_uso_em)`.
    """
    quantas = len(ativas) - limite + 1
    if quantas <= 0:
        return []
    ordenadas = sorted(ativas, key=lambda sessao: (sessao[1], sessao[0]))
    return [sessao_id for sessao_id, _ in ordenadas[:quantas]]
