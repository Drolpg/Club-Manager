"""Política padrão de cache da API (RNF-07, RNF-17).

Toda resposta sob `/api/` que ainda não define `Cache-Control` sai com `no-store`. Valores já definidos
pelos módulos (anexos, relatórios e ativos públicos da marca, ADR-021) são preservados; o middleware não
conhece módulos nem mantém lista de rotas (ADR-001).
"""

from collections.abc import Callable

from django.http import HttpRequest
from django.http.response import HttpResponseBase

PREFIXO_DA_API = "/api/"


class SemCacheNaApi:
    """Põe `Cache-Control: no-store` em toda resposta de `/api/` sem cabeçalho de cache."""

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponseBase]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponseBase:
        resposta = self.get_response(request)
        if request.path.startswith(PREFIXO_DA_API) and "Cache-Control" not in resposta:
            resposta["Cache-Control"] = "no-store"
        return resposta
