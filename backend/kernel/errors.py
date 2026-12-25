"""Erros para o cliente: sempre o mesmo envelope, com código estável.

    {"error": {"code": "NAO_ESTA_EM_ANALISE", "message": "...", "details": null}}

Nunca sai stack trace, SQL nem mensagem interna (docs/sdd/00-constitution.md).
"""

import logging
from typing import Any

from django.core.exceptions import PermissionDenied
from django.http import Http404, HttpRequest, JsonResponse
from rest_framework import exceptions, serializers, status
from rest_framework.response import Response

logger = logging.getLogger(__name__)

_INTERNAL_MESSAGE = "Erro interno. Tente de novo; se continuar, avise o administrador."


class BusinessError(Exception):
    """Regra de negócio violada. O `code` é contrato com os clientes e não muda."""

    def __init__(self, code: str, message: str, *, status: int = 422, details: Any = None) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status
        self.details = details


def envelope(code: str, message: str, details: Any = None) -> dict[str, Any]:
    return {"error": {"code": code, "message": message, "details": details}}


def _frases() -> list[tuple[str, str, str]]:
    """Código, começo do texto padrão do DRF e a frase para quem usa. O formato fica depois do começo."""

    def padrao(campo: type[serializers.Field[Any, Any, Any, Any]], codigo: str) -> str:
        return str(campo.default_error_messages[codigo]).partition("{")[0]

    return [
        ("invalid", padrao(serializers.UUIDField, "invalid"), "Escolha uma opção da lista."),
        ("invalid", padrao(serializers.DateField, "invalid"), "Informe uma data válida."),
        ("invalid", padrao(serializers.DateTimeField, "invalid"), "Informe uma data e uma hora válidas."),
        ("invalid", padrao(serializers.TimeField, "invalid"), "Informe uma hora válida."),
        ("blank", padrao(serializers.CharField, "blank"), "Preencha este campo."),
    ]


def _para_quem_usa(detalhes: Any, frases: list[tuple[str, str, str]]) -> Any:
    """Troca só o texto das recusas padrão. O código, a forma e as mensagens do sistema não mudam."""
    if isinstance(detalhes, list):
        return [_para_quem_usa(item, frases) for item in detalhes]
    if isinstance(detalhes, str):
        # A recusa de uma escolha repete o que veio. Meio emoji, que o JSON aceita, não cabe na resposta.
        return detalhes.encode("utf-8", "replace").decode("utf-8")
    if not isinstance(detalhes, dict):
        return detalhes
    texto, codigo = detalhes.get("message"), detalhes.get("code")
    if isinstance(texto, str) and isinstance(codigo, str):
        for do_codigo, comeco, frase in frases:
            if codigo == do_codigo and texto.startswith(comeco):
                return {**detalhes, "message": frase}
        return {**detalhes, "message": _para_quem_usa(texto, frases)}
    return {campo: _para_quem_usa(item, frases) for campo, item in detalhes.items()}


def _cabecalhos(exc: exceptions.APIException) -> dict[str, str]:
    """Os que o DRF manda: como se autenticar, no 401, e quanto esperar, no 429."""
    cabecalhos = {}
    if autenticar := getattr(exc, "auth_header", None):
        cabecalhos["WWW-Authenticate"] = str(autenticar)
    if (espera := getattr(exc, "wait", None)) is not None:
        cabecalhos["Retry-After"] = str(int(espera))
    return cabecalhos


def exception_handler(exc: Exception, context: dict[str, Any]) -> Response:
    """Handler do DRF. Converte toda exceção no envelope."""
    if isinstance(exc, BusinessError):
        return Response(envelope(exc.code, exc.message, exc.details), status=exc.status)

    if isinstance(exc, Http404):
        exc = exceptions.NotFound()
    elif isinstance(exc, PermissionDenied):
        exc = exceptions.PermissionDenied()

    if isinstance(exc, exceptions.ValidationError):
        detalhes = _para_quem_usa(exc.get_full_details(), _frases())
        return Response(
            envelope("VALIDATION_ERROR", "Os dados enviados são inválidos.", detalhes),
            status=exc.status_code,
        )

    if isinstance(exc, exceptions.APIException):
        code = str(exc.default_code).upper()
        return Response(envelope(code, str(exc.detail)), status=exc.status_code, headers=_cabecalhos(exc))

    logger.exception("Erro não tratado em %s", context.get("view"))
    return Response(
        envelope("INTERNAL_ERROR", _INTERNAL_MESSAGE), status=status.HTTP_500_INTERNAL_SERVER_ERROR
    )


def handler404(request: HttpRequest, exception: Exception) -> JsonResponse:
    """Rota que não existe, fora das views do DRF."""
    return JsonResponse(envelope("NOT_FOUND", "Recurso não encontrado."), status=404)


def handler500(request: HttpRequest) -> JsonResponse:
    return JsonResponse(envelope("INTERNAL_ERROR", _INTERNAL_MESSAGE), status=500)


CSRF_MESSAGE = "A página ficou desatualizada. Recarregue e tente de novo."


def csrf_failure(request: HttpRequest, reason: str = "") -> JsonResponse:
    """Escrita sem o token CSRF válido. O motivo fica só no log do Django."""
    return JsonResponse(envelope("CSRF_FAILED", CSRF_MESSAGE), status=403)
