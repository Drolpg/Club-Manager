"""Peças do contrato OpenAPI da API (ADR-025) que não pertencem a nenhum módulo.

A extensão da sessão do site é registrada no `ready()` do `kernel`; o gancho `declarar_erros` e as respostas
de download são usados pela configuração do drf-spectacular e pelas rotas que entregam arquivo.
"""

from typing import Any

from django.conf import settings
from drf_spectacular.extensions import OpenApiAuthenticationExtension
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiResponse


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


# O envelope de sempre (kernel.errors.envelope). O `code` é texto, e não enum: um código novo continua sendo
# mudança aditiva; a lista dos códigos e de quando cada um sai fica na seção 4 da 01-spec.
ERRO: dict[str, Any] = {
    "type": "object",
    "required": ["error"],
    "properties": {
        "error": {
            "type": "object",
            "required": ["code", "message", "details"],
            "properties": {
                "code": {"type": "string", "description": "Código estável do erro."},
                "message": {"type": "string", "description": "Mensagem para a pessoa."},
                "details": {"description": "Detalhes, como os campos em `VALIDATION_ERROR`; nulo se não há."},
            },
        }
    },
}

_DESCRICOES = {
    "400": "Entrada inválida (`VALIDATION_ERROR`).",
    "401": "Sem credencial válida (`NOT_AUTHENTICATED`).",
    "403": "Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site).",
    "404": "Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`).",
    "409": "Conflito com o que já existe.",
    "422": "Regra de negócio violada pela situação atual do item.",
    "415": "Tipo de conteúdo do corpo não aceito pela rota (`UNSUPPORTED_MEDIA_TYPE`).",
    "429": "Muitas tentativas (`MUITAS_TENTATIVAS`).",
    "503": "O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos.",
    "500": "Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log.",
}
_METODOS = ("get", "post", "put", "patch", "delete")
_ESCRITA = frozenset({"post", "put", "patch", "delete"})


def _codigos(caminho: str, metodo: str, operacao: dict[str, Any]) -> set[str]:
    """Os erros que a operação pode dar, pela regra geral de erros do contrato."""
    seguranca = operacao.get("security", [])
    logada = bool(seguranca) and {} not in seguranca
    codigos = {"500"}
    entradas = {parametro.get("in") for parametro in operacao.get("parameters", [])}
    if "requestBody" in operacao or entradas & {"query", "header"}:
        codigos.add("400")
    if logada:
        codigos |= {"401", "403"}
    if "{" in caminho:
        codigos.add("404")
    if metodo in _ESCRITA:
        codigos |= {"409", "422"} if logada else {"429", "503"}
    return codigos


def declarar_erros(result: dict[str, Any], generator: Any, request: Any, public: bool) -> dict[str, Any]:
    """Gancho do drf-spectacular: o componente `Erro` e as respostas de erro de cada operação.

    Não sobrescreve o que a rota já declarou; o que a regra geral não cobre é declarado na própria rota.
    """
    result.setdefault("components", {}).setdefault("schemas", {})["Erro"] = ERRO
    referencia = {"$ref": "#/components/schemas/Erro"}
    for caminho, item in result.get("paths", {}).items():
        for metodo in _METODOS:
            operacao = item.get(metodo)
            if operacao is None:
                continue
            respostas = operacao.setdefault("responses", {})
            for codigo in sorted(_codigos(caminho, metodo, operacao)):
                respostas.setdefault(
                    codigo,
                    {
                        "description": _DESCRICOES[codigo],
                        "content": {"application/json": {"schema": referencia}},
                    },
                )
    return result


def resposta_de_arquivo(*tipos: str) -> dict[tuple[int, str], Any]:
    """A resposta 200 de um download, com o tipo de conteúdo real de cada formato que a rota entrega."""
    return {(200, tipo): OpenApiTypes.BINARY for tipo in tipos}


def erros_da_rota(*codigos: int) -> dict[int, OpenApiResponse]:
    """Respostas de erro que a regra geral não cobre, declaradas na própria rota com o envelope `Erro`.

    Por exemplo, o 401 do login, que é uma rota aberta, ou o 409 de um download que ainda não está pronto.
    """
    referencia = {"$ref": "#/components/schemas/Erro"}
    return {
        codigo: OpenApiResponse(response=referencia, description=_DESCRICOES[str(codigo)])
        for codigo in codigos
    }
