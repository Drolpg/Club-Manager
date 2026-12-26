"""Permissões HTTP das rotas de `marca` (o serviço também confere `marca.gerenciar`)."""

import uuid

from rest_framework.permissions import BasePermission
from rest_framework.request import Request
from rest_framework.views import APIView

from marca.apps import PERM_GERENCIAR_MARCA
from permissoes import public as permissoes


def _usuario_id(request: Request) -> uuid.UUID | None:
    usuario = request.user
    if not (getattr(usuario, "is_authenticated", False) and getattr(usuario, "is_active", False)):
        return None
    raw_id = getattr(usuario, "id", None)
    return uuid.UUID(str(raw_id)) if raw_id is not None else None


class PodeGerenciarMarca(BasePermission):
    """Admin ativo ou diretor ativo com a permissão `marca.gerenciar`."""

    def has_permission(self, request: Request, view: APIView) -> bool:
        usuario_id = _usuario_id(request)
        return usuario_id is not None and permissoes.pode(usuario_id, PERM_GERENCIAR_MARCA)
