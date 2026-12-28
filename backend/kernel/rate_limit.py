"""Contagem de ocorrências por chave, numa janela de tempo, guardada no cache.

Quem decide o que contar e o que fazer ao chegar no limite é o serviço que chama. Aqui não há regra de
negócio.

Com o cache fora do ar, toda função recusa com `INDISPONIVEL`: seguir sem contar tiraria o limite de quem
tenta adivinhar uma senha.
"""

import hashlib
import logging
from collections.abc import Iterator, Sequence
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


def hit(scope: str, identifier: str, *, window: int) -> int:
    """Conta uma ocorrência e devolve o total com ela. A janela, em segundos, começa na primeira.

    O total sai da mesma operação que conta: pedidos simultâneos recebem números diferentes.
    """
    key = cache_key(scope, identifier)
    with _ou_indisponivel(scope):
        while not cache.add(key, 1, timeout=window):
            try:
                total = int(cache.incr(key))
            except ValueError:
                # A chave venceu entre o add e o incr.
                continue
            if total == 1:
                # Venceu no meio do incr, que a recriou sem prazo: sem isto, a contagem não acabaria.
                cache.touch(key, window)
            return total
        return 1


def undo(scope: str, identifier: str) -> None:
    """Desconta uma ocorrência contada com `hit`."""
    key = cache_key(scope, identifier)
    with _ou_indisponivel(scope):
        try:
            if int(cache.decr(key)) < 0:
                # Venceu no meio do decr, que a recriou sem prazo.
                cache.delete(key)
        except ValueError:
            # A janela acabou: não há o que descontar.
            return


def allow(counts: Sequence[tuple[str, str, int]], *, window: int) -> bool:
    """Conta uma ocorrência em cada `(escopo, chave, limite)` e diz se nenhum limite foi passado.

    Conta antes de conferir: conferindo antes, pedidos simultâneos passavam do limite. O que é recusado sai de
    todas as contagens, para um limite não gastar o outro.
    """
    for position, (scope, identifier, limit) in enumerate(counts, 1):
        if hit(scope, identifier, window=window) > limit:
            for counted_scope, counted_identifier, _ in counts[:position]:
                undo(counted_scope, counted_identifier)
            return False
    return True


def exceeded(scope: str, identifier: str, *, limit: int) -> bool:
    with _ou_indisponivel(scope):
        return int(cache.get(cache_key(scope, identifier), 0)) >= limit


def reset(scope: str, identifier: str) -> None:
    with _ou_indisponivel(scope):
        cache.delete(cache_key(scope, identifier))
