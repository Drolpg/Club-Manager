"""Contagem de ocorrências por chave, numa janela de tempo, guardada no cache.

Quem decide o que contar e o que fazer ao chegar no limite é o serviço que chama. Aqui não há regra de
negócio.

Com o cache fora do ar, toda função recusa com `INDISPONIVEL`: seguir sem contar tiraria o limite de quem
tenta adivinhar uma senha.
"""

import hashlib
import logging
from collections.abc import Iterator
from contextlib import contextmanager

from django.core.cache import cache
from redis.exceptions import RedisError

from kernel.errors import BusinessError

logger = logging.getLogger(__name__)


@contextmanager
def _ou_indisponivel(scope: str) -> Iterator[None]:
    try:
        yield
    except RedisError as erro:
        # Só o tipo do erro: o identificador pode ser um e-mail ou um IP.
        logger.error("O cache não respondeu ao limite de %s: %s", scope, type(erro).__name__)
        raise BusinessError(
            "INDISPONIVEL",
            "O sistema está indisponível no momento. Tente de novo em alguns minutos.",
            status=503,
        ) from erro


def cache_key(scope: str, identifier: str) -> str:
    # O identificador pode ser um e-mail ou um IP: vai para o cache só como hash.
    digest = hashlib.sha256(identifier.encode()).hexdigest()
    return f"rate:{scope}:{digest}"


def hit(scope: str, identifier: str, *, window: int) -> None:
    """Conta uma ocorrência. A janela, em segundos, começa na primeira."""
    key = cache_key(scope, identifier)
    with _ou_indisponivel(scope):
        if cache.add(key, 1, timeout=window):
            return
        try:
            cache.incr(key)
        except ValueError:
            # A chave venceu entre o add e o incr.
            cache.add(key, 1, timeout=window)


def exceeded(scope: str, identifier: str, *, limit: int) -> bool:
    with _ou_indisponivel(scope):
        return int(cache.get(cache_key(scope, identifier), 0)) >= limit


def reset(scope: str, identifier: str) -> None:
    with _ou_indisponivel(scope):
        cache.delete(cache_key(scope, identifier))
