"""A impressão digital do certificado que assina o aplicativo: o SHA-256 dele, em hexadecimal."""

import re

_HEXA = re.compile(r"[0-9a-f]{64}")
_COM_DOIS_PONTOS = re.compile(r"[0-9a-f]{2}(:[0-9a-f]{2}){31}")


def normalizar(texto: str) -> str:
    """Só os 64 dígitos, em minúsculas. Vazia continua vazia: é a publicação desligada."""
    limpo = texto.strip().lower()
    if _COM_DOIS_PONTOS.fullmatch(limpo):
        limpo = limpo.replace(":", "")
    if limpo and not _HEXA.fullmatch(limpo):
        raise ValueError("A impressão digital precisa ter 64 dígitos hexadecimais, com ou sem dois-pontos.")
    return limpo


def com_dois_pontos(impressao: str) -> str:
    """A forma que o Android lê no `assetlinks.json`: pares em maiúsculas, separados por dois-pontos."""
    return ":".join(impressao[inicio : inicio + 2] for inicio in range(0, len(impressao), 2)).upper()
