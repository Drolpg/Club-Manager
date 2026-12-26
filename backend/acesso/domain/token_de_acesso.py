"""Token de acesso da sessão do aplicativo (ADR-023): gerado aqui, guardado no servidor só como hash.

O token é aleatório e longo (256 bits), então o hash não precisa de sal nem de um algoritmo lento: não há
dicionário a atacar, e a busca pelo hash precisa ser direta a cada requisição.
"""

import hashlib
import re
import secrets

# Identifica o tipo do segredo: ajuda a achar um token vazado num log ou num texto.
PREFIXO = "cma_"
_BYTES = 32
_FORMATO = re.compile(r"cma_[A-Za-z0-9_-]{43}")


def gerar() -> str:
    """Um token novo: o prefixo e 32 bytes aleatórios em base64 para URL (43 caracteres)."""
    return PREFIXO + secrets.token_urlsafe(_BYTES)


def formato_valido(token: str) -> bool:
    """Barra o que não pode ser um token antes de consultar o banco."""
    return _FORMATO.fullmatch(token) is not None


def hash_do_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
