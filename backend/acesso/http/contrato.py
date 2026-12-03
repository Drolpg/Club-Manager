"""O token da sessão do aplicativo no contrato OpenAPI (ADR-023, ADR-025).

Importado no `ready()` de `AcessoConfig`, para o drf-spectacular registrar a extensão.
"""

from typing import Any

from drf_spectacular.extensions import OpenApiAuthenticationExtension


# O `__init_subclass__` das extensões do drf-spectacular não tem tipo.
class EsquemaDoTokenDoApp(OpenApiAuthenticationExtension):  # type: ignore[no-untyped-call]
    """O token de acesso da sessão do aplicativo, no cabeçalho `Authorization: Bearer`."""

    target_class = "acesso.http.autenticacao.AutenticacaoPorToken"
    name = "token"

    def get_security_definition(self, auto_schema: Any) -> dict[str, Any]:
        return {
            "type": "http",
            "scheme": "bearer",
            "description": (
                "Token opaco da sessão do aplicativo, devolvido uma única vez em `token_de_acesso` pelo "
                "login do app. A requisição com o token não usa cookie nem CSRF."
            ),
        }
