"""As rotas do app nunca leem nem gravam cookie (regra 13 e CA-12 da especificação funcional; ADR-023).

Com `SESSION_SAVE_EVERY_REQUEST`, a sessão do Django regravaria e reenviaria o cookie que chegasse numa rota
do app. Por isso este middleware fica antes do `SessionMiddleware` e tira das requisições a `acesso/app/` os
cookies de sessão e de CSRF: a sessão da requisição fica vazia, nada é gravado nem reenviado, e a sessão do
site no banco não muda. Nenhuma outra rota é afetada.
"""

from collections.abc import Callable

from django.conf import settings
from django.http import HttpRequest, HttpResponse

PREFIXO_DAS_ROTAS_DO_APP = "/api/v1/acesso/app/"


class CookiesForaDasRotasDoApp:
    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        if request.path.startswith(PREFIXO_DAS_ROTAS_DO_APP):
            request.COOKIES.pop(settings.SESSION_COOKIE_NAME, None)
            request.COOKIES.pop(settings.CSRF_COOKIE_NAME, None)
        return self.get_response(request)
