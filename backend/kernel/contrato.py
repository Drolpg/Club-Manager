"""Peças do contrato OpenAPI da API (ADR-025) que não pertencem a nenhum módulo.

Importado no `ready()` do `kernel`, para o drf-spectacular registrar a extensão.
"""

from typing import Any

from django.conf import settings
from drf_spectacular.extensions import OpenApiAuthenticationExtension


# O `__init_subclass__` das extensões do drf-spectacular não tem tipo.
class EsquemaDaSessaoDoSite(OpenApiAuthenticationExtension):  # type: ignore[no-untyped-call]
    """A sessão do site em cookie (ADR-008), como o contrato a declara."""

    target_class = "kernel.http.SessionAuthentication"
    name = "sessao"

    def get_security_definition(self, auto_schema: Any) -> dict[str, Any]:
        return {
            "type": "apiKey",
            "in": "cookie",
            "name": settings.SESSION_COOKIE_NAME,
            "description": (
                "Sessão do site, aberta pelo login em `acesso/sessao/`. Toda escrita exige o cabeçalho "
                f"`X-CSRFToken` com o valor do cookie `{settings.CSRF_COOKIE_NAME}`."
            ),
        }
