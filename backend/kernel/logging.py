"""Logs estruturados com ID de correlação (RNF-13).

Cada requisição ganha um `request_id`, devolvido no cabeçalho `X-Request-ID` e incluído em toda linha de log.
Não registre dados pessoais, tokens nem segredos.
"""

import json
import logging
import re
import uuid
from collections.abc import Callable
from contextvars import ContextVar
from datetime import UTC, datetime

from django.http import HttpRequest, HttpResponse

request_id_var: ContextVar[str | None] = ContextVar("request_id", default=None)

_HEADER = "X-Request-ID"
_VALID = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
# Onde o ID fica no próprio pedido. Cabeçalho do cliente entra em `META` como `HTTP_...`: não a alcança.
_NO_PEDIDO = "club_manager.request_id"


def _id_da_linha(record: logging.LogRecord) -> str | None:
    """O ID da requisição em curso ou, se ela já saiu dos middlewares, o do pedido que veio com o registro.

    O Django escreve a linha da recusa (`django.request`) depois do último middleware, quando a variável de
    contexto já voltou ao que era. Do pedido só se lê o ID.
    """
    em_curso = request_id_var.get()
    if em_curso is not None:
        return em_curso
    # O servidor de desenvolvimento põe um socket em `record.request`, e não um pedido.
    meta = getattr(getattr(record, "request", None), "META", None)
    return meta.get(_NO_PEDIDO) if isinstance(meta, dict) else None


class RequestIdMiddleware:
    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        received = request.headers.get(_HEADER, "")
        # Só reaproveita o ID recebido se tiver formato seguro; senão gera outro.
        request_id = received if _VALID.fullmatch(received) else uuid.uuid4().hex
        request.META[_NO_PEDIDO] = request_id
        token = request_id_var.set(request_id)
        try:
            response = self.get_response(request)
        finally:
            request_id_var.reset(token)
        response[_HEADER] = request_id
        return response


# O que uma linha pode levar do `extra`: IDs, códigos e medidas. Outro campo é ignorado, para que um nome ou
# e-mail passado ali por engano não chegue ao log.
_CAMPOS_DO_EXTRA = (
    "evento_id",
    "pedido_id",
    "solicitacao_id",
    "acontecimento",
    "etapa",
    "erro",
    "tipo",
    "formato",
    "duracao_ms",
    "linhas",
    "memoria_max_kb",
)


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        line: dict[str, object] = {
            "time": datetime.fromtimestamp(record.created, UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "request_id": _id_da_linha(record),
        }
        line.update({campo: getattr(record, campo) for campo in _CAMPOS_DO_EXTRA if hasattr(record, campo)})
        if record.exc_info:
            line["exception"] = self.formatException(record.exc_info)
        return json.dumps(line, ensure_ascii=False, default=str)
