"""O atendimento do gunicorn no Windows, onde ele não sobe inteiro, porque o sistema não tem `fork`.

Só o processo que cria e vigia os outros fica de fora. A leitura do `gunicorn.conf.py` e dos argumentos, o
servidor de threads, o leitor de HTTP e o registro de acesso são os do gunicorn. Recebe os mesmos argumentos.
"""

import os
import signal
import socket
import sys
from types import ModuleType
from typing import Any


def _completar_o_sistema() -> None:
    """O gunicorn importa estes nomes ao carregar, e o atendimento de um pedido não usa nenhum."""
    for modulo in ("fcntl", "grp", "pwd"):
        sys.modules.setdefault(modulo, ModuleType(modulo))
    for numero, nome in enumerate(("HUP", "QUIT", "USR1", "USR2", "WINCH", "CHLD", "TTIN", "TTOU"), 100):
        if not hasattr(signal, f"SIG{nome}"):
            setattr(signal, f"SIG{nome}", numero)
    vars(socket).setdefault("AF_UNIX", -1)
    for nome in ("geteuid", "getegid"):
        if not hasattr(os, nome):
            setattr(os, nome, lambda: 0)


def atender() -> None:
    _completar_o_sistema()
    from gunicorn.app.wsgiapp import WSGIApplication
    from gunicorn.workers import base, gthread

    # O arquivo com que o processo principal vigia este, que aqui não existe.
    base.WorkerTmp = lambda _cfg: None
    aplicacao: Any = WSGIApplication("%(prog)s [OPTIONS] [APP_MODULE]")
    cfg = aplicacao.cfg
    [endereco] = cfg.address
    with socket.create_server(endereco) as servidor:
        worker: Any = cfg.worker_class(0, os.getpid(), [servidor], aplicacao, 30, cfg, cfg.logger_class(cfg))
        worker.wsgi = aplicacao.wsgi()
        while True:
            cliente, origem = servidor.accept()
            with cliente:
                worker.handle(gthread.TConn(cfg, cliente, origem, endereco))


if __name__ == "__main__":
    atender()
