"""Permissões HTTP das rotas de `aplicativo` (o serviço confere o administrador de novo)."""

from rest_framework.permissions import BasePermission
from rest_framework.request import Request
from rest_framework.views import APIView


class EhAdmin(BasePermission):
    """O papel de admin. O acesso total de um diretor não basta (RN-052)."""

    def has_permission(self, request: Request, view: APIView) -> bool:
        usuario = request.user
        return (
            bool(getattr(usuario, "is_authenticated", False))
            and bool(getattr(usuario, "is_active", False))
            and bool(getattr(usuario, "admin", False))
        )
