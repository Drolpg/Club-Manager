"""Duas transações reais que se cruzam num ponto escolhido, sem depender da sorte do agendador.

A primeira tarefa para depois de `funcao`, ainda sem confirmar a transação, e só então a segunda começa. A
primeira segue quando a segunda termina ou, se a segunda ficou presa numa trava, depois de uma espera curta.
"""

import threading
import uuid
from collections.abc import Callable
from typing import Any
from unittest import mock

from django.db import DatabaseError, connection
from rest_framework.test import APIClient

from financeiro.tests.conftest import client, novo_diretor
from kernel.errors import BusinessError

Tarefa = Callable[[], Any]
_LIMITE = 30
_ESPERA_PELA_OUTRA = 2.0


def _rodar(tarefa: Tarefa) -> str:
    try:
        tarefa()
    except BusinessError as erro:
        return erro.code
    except DatabaseError:
        return "IMPASSE"
    finally:
        connection.close()
    return "sucesso"


def _iniciar(tarefas: dict[str, Tarefa], resultados: dict[str, str]) -> list[threading.Thread]:
    def guardar(nome: str, tarefa: Tarefa) -> None:
        resultados[nome] = _rodar(tarefa)

    threads = [threading.Thread(target=guardar, args=item, daemon=True) for item in tarefas.items()]
    for thread in threads:
        thread.start()
    return threads


def _esperar(threads: list[threading.Thread]) -> None:
    for thread in threads:
        thread.join(timeout=_LIMITE)
    assert not any(thread.is_alive() for thread in threads)


def cruzar(primeira: Tarefa, segunda: Tarefa, *, modulo: Any, funcao: str) -> tuple[str, str]:
    """Os resultados da primeira e da segunda: "sucesso", o código do erro ou "IMPASSE"."""
    original = getattr(modulo, funcao)
    parada, segunda_terminou = threading.Event(), threading.Event()

    def parar_depois(*args: Any, **kwargs: Any) -> Any:
        resultado = original(*args, **kwargs)
        if not parada.is_set():
            parada.set()
            segunda_terminou.wait(timeout=_ESPERA_PELA_OUTRA)
        return resultado

    def segunda_e_avisa() -> None:
        try:
            segunda()
        finally:
            segunda_terminou.set()

    resultados: dict[str, str] = {}
    with mock.patch.object(modulo, funcao, parar_depois):
        threads = _iniciar({"primeira": primeira}, resultados)
        assert parada.wait(timeout=_LIMITE), resultados
        threads += _iniciar({"segunda": segunda_e_avisa}, resultados)
        _esperar(threads)
    return resultados["primeira"], resultados["segunda"]


def ao_mesmo_tempo(primeira: Tarefa, segunda: Tarefa) -> tuple[str, str]:
    """As duas largam juntas, e o banco decide a ordem."""
    barreira = threading.Barrier(2)

    def largar(tarefa: Tarefa) -> Tarefa:
        def rodar() -> None:
            barreira.wait(timeout=_LIMITE)
            tarefa()

        return rodar

    resultados: dict[str, str] = {}
    _esperar(_iniciar({"primeira": largar(primeira), "segunda": largar(segunda)}, resultados))
    return resultados["primeira"], resultados["segunda"]


def admin_e_cliente() -> tuple[Any, APIClient]:
    admin = novo_diretor("adm", admin=True)
    return admin, client(admin)


def garantir_setor(c_admin: APIClient) -> uuid.UUID:
    """Um teste transacional anterior pode ter esvaziado os setores semeados."""
    setores = c_admin.get("/api/v1/permissoes/setores/").json()
    if not setores:
        resposta = c_admin.post("/api/v1/permissoes/setores/", {"nome": "Futebol"}, format="json")
        assert resposta.status_code == 201, resposta.content
        setores = [resposta.json()]
    return uuid.UUID(setores[0]["id"])
