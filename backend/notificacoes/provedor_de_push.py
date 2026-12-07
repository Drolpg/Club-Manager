"""Fronteira com o provedor de push (ADR-024).

`PROVEDOR_DE_PUSH` é o caminho em texto da classe do provedor, como `GOOGLE_VERIFIER`; sem ele, o push não
está configurado e os envios nascem dispensados (o sistema funciona sem a conta do provedor).
"""

from django.conf import settings


def configurado() -> bool:
    return bool(getattr(settings, "PROVEDOR_DE_PUSH", None))
