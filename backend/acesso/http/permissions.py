from rest_framework.permissions import BasePermission
from rest_framework.request import Request
from rest_framework.views import APIView

from acesso import portas
from acesso.models import SessaoDoAplicativo, Usuario
from kernel import rate_limit
from kernel.errors import BusinessError
from kernel.http import origem

# Rotas abertas de escrita: 20 requisições por minuto por IP (technical-spec, "Limites").
_LIMITE_POR_IP = 20
_JANELA_POR_IP = 60


class EhAdmin(BasePermission):
    """Na etapa 1, convites e usuários são administrados só pelo admin. O serviço confere de novo."""

    def has_permission(self, request: Request, view: APIView) -> bool:
        return isinstance(request.user, Usuario) and request.user.is_active and request.user.admin


class PodeGerenciarConvites(BasePermission):
    """Admin, ou quem a porta de `permissoes` liberar (`convites.gerenciar`). O serviço confere de novo."""

    def has_permission(self, request: Request, view: APIView) -> bool:
        usuario = request.user
        return (
            isinstance(usuario, Usuario) and usuario.is_active and portas.pode_gerenciar_convites(usuario.id)
        )


def limitar_por_ip(request: Request) -> None:
    """Conta a requisição e recusa quando o IP passa do limite das rotas abertas."""
    lugar = origem(request._request)
    if rate_limit.exceeded("rotas-abertas", lugar, limit=_LIMITE_POR_IP):
        raise BusinessError(
            "MUITAS_TENTATIVAS", "Muitas tentativas. Espere um minuto e tente de novo.", status=429
        )
    rate_limit.hit("rotas-abertas", lugar, window=_JANELA_POR_IP)


class SessaoDoAppAtual(BasePermission):
    """Só a requisição autenticada pelo token de uma sessão do aplicativo (o cookie do site não serve)."""

    def has_permission(self, request: Request, view: APIView) -> bool:
        usuario = request.user
        return (
            isinstance(usuario, Usuario)
            and usuario.is_active
            and isinstance(request.auth, SessaoDoAplicativo)
        )
