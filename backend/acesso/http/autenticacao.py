"""Autenticação pelo token de acesso da sessão do aplicativo (ADR-023).

Configurada em `config/settings.py` antes da sessão do site: com `Authorization: Bearer`, só o token decide
e o cookie nem é lido (regra 12 da especificação funcional). Sem o cabeçalho, devolve `None` e a sessão do
site decide como sempre. A requisição com token não usa cookie, e o navegador não manda esse cabeçalho de
outro site sem CORS: por isso não há CSRF aqui.
"""

from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import NotAuthenticated
from rest_framework.request import Request

from acesso.models import SessaoDoAplicativo, Usuario
from acesso.services import sessao_do_aplicativo

_ESQUEMA = b"bearer"


class AutenticacaoPorToken(BaseAuthentication):
    def authenticate(self, request: Request) -> tuple[Usuario, SessaoDoAplicativo] | None:
        partes = get_authorization_header(request).split()
        if not partes or partes[0].lower() != _ESQUEMA:
            return None
        # Qualquer token que não vale recebe a mesma resposta de quem não mandou credencial (P3). O token só é
        # lido do cabeçalho, nunca da URL.
        if len(partes) != 2:
            raise NotAuthenticated
        try:
            token = partes[1].decode("ascii")
        except UnicodeDecodeError:
            raise NotAuthenticated from None
        resultado = sessao_do_aplicativo.autenticar(token=token)
        if resultado is None:
            raise NotAuthenticated
        return resultado

    def authenticate_header(self, request: Request) -> str:
        # Com um valor aqui, o DRF responde 401 (e não 403) a quem não se autenticou.
        return "Bearer"
