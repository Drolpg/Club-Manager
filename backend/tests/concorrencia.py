"""Duas transações reais que se cruzam, sempre na mesma ordem (use com `django_db(transaction=True)`)."""

import threading
import time
from collections.abc import Callable
from typing import Any

from django.db import DatabaseError, connection, transaction

from kernel.errors import BusinessError

SUCESSO = "sucesso"
_ESPERA = 30


def _esperando_trava(pid: int) -> bool:
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1 FROM pg_locks WHERE pid = %s AND NOT granted", [pid])
        return cursor.fetchone() is not None


def cruzar(primeira: Callable[[], Any], segunda: Callable[[], Any]) -> str:
    """Faz a `primeira` e só a confirma depois que a `segunda`, noutra conexão, terminou ou parou numa trava.

    Devolve como a `segunda` acabou: `sucesso`, o código do erro de negócio ou `ERRO_DO_BANCO`. Qualquer outra
    exceção dela sobe para o teste.
    """
    pids: list[int] = []
    resultados: list[str] = []
    inesperados: list[Exception] = []

    def rodar() -> None:
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_backend_pid()")
                pids.append(cursor.fetchone()[0])
            segunda()
            resultados.append(SUCESSO)
        except BusinessError as erro:
            resultados.append(erro.code)
        except DatabaseError:
            resultados.append("ERRO_DO_BANCO")
        except Exception as erro:
            inesperados.append(erro)
        finally:
            connection.close()

    thread = threading.Thread(target=rodar)
    with transaction.atomic():
        primeira()
        thread.start()
        limite = time.monotonic() + _ESPERA
        while thread.is_alive() and not (pids and _esperando_trava(pids[0])):
            assert time.monotonic() < limite, "a segunda transação não terminou nem parou numa trava"
            time.sleep(0.02)
    thread.join(timeout=_ESPERA)
    assert not thread.is_alive()
    if inesperados:
        raise inesperados[0]
    return resultados[0]
