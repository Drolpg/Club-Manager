"""Serviço de consulta das ações gerais do módulo `marca` (RF-169, ADR-026)."""

import uuid

from marca.apps import PERM_GERENCIAR_MARCA
from marca.domain import autorizacao as dominio
from permissoes import public as permissoes


def acoes_gerais(ator_id: uuid.UUID) -> tuple[str, ...]:
    """O que o ator pode administrar em `marca` agora, sem gravar auditoria (RF-169, ADR-026)."""
    return dominio.acoes_gerais(pode_gerenciar_marca=permissoes.pode(ator_id, PERM_GERENCIAR_MARCA))
