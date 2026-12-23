"""Agendar com a fila fora do ar: falha rápido, uma vez por tarefa em cada transação (ADR-006, RNF-10)."""

import socket
import threading
import time
from collections.abc import Iterator
from unittest import mock

import pytest
from django.conf import settings
from django.db import transaction
from kombu.connection import Connection
from kombu.exceptions import OperationalError

from kernel import fila
from notificacoes import tasks

FORA_DO_AR = OperationalError("fila fora do ar")


@pytest.fixture
def email() -> Iterator[mock.MagicMock]:
    with mock.patch.object(tasks.enviar_email, "delay", side_effect=FORA_DO_AR) as delay:
        yield delay


@pytest.fixture
def push() -> Iterator[mock.MagicMock]:
    with mock.patch.object(tasks.enviar_push, "delay", side_effect=FORA_DO_AR) as delay:
        yield delay


@pytest.mark.django_db(transaction=True)
def test_no_lote_cada_tarefa_e_tentada_uma_vez_so_depois_da_primeira_falha(
    email: mock.MagicMock, push: mock.MagicMock, caplog: pytest.LogCaptureFixture
) -> None:
    with transaction.atomic():
        for numero in range(300):
            fila.agendar(tasks.enviar_email, f"email-{numero}")
            fila.agendar(tasks.enviar_push, f"push-{numero}")

    email.assert_called_once_with("email-0")
    push.assert_called_once_with("push-0")
    assert caplog.text.count("OperationalError: fila fora do ar") == 2


@pytest.mark.django_db(transaction=True)
def test_a_transacao_seguinte_tenta_de_novo(email: mock.MagicMock) -> None:
    with transaction.atomic():
        fila.agendar(tasks.enviar_email, "primeira")
    email.side_effect = None
    with transaction.atomic():
        fila.agendar(tasks.enviar_email, "segunda")
        fila.agendar(tasks.enviar_email, "terceira")
    fila.agendar(tasks.enviar_email, "sem transação")

    assert [c.args[0] for c in email.call_args_list] == ["primeira", "segunda", "terceira", "sem transação"]


@pytest.mark.django_db(transaction=True)
def test_o_que_foi_desfeito_nao_e_agendado(email: mock.MagicMock) -> None:
    email.side_effect = None

    def desfazer() -> None:
        with transaction.atomic():
            fila.agendar(tasks.enviar_email, "desfeita")
            raise RuntimeError

    with transaction.atomic():
        with pytest.raises(RuntimeError):
            desfazer()
        fila.agendar(tasks.enviar_email, "gravada")

    email.assert_called_once_with("gravada")


def test_o_erro_que_nao_e_da_fila_nao_e_escondido(email: mock.MagicMock) -> None:
    email.side_effect = TypeError("argumento errado")

    with pytest.raises(TypeError):
        fila.agendar_agora(tasks.enviar_email, "1")


def test_o_redis_que_aceita_a_conexao_e_nao_responde_nao_prende_quem_publica() -> None:
    """Sem prazo no transporte, publicar esperaria para sempre."""
    erros: list[Exception] = []
    with socket.create_server(("127.0.0.1", 0)) as mudo:

        def publicar() -> None:
            url = f"redis://127.0.0.1:{mudo.getsockname()[1]}/0"
            opcoes = getattr(settings, "CELERY_BROKER_TRANSPORT_OPTIONS", {})
            politica = getattr(settings, "CELERY_TASK_PUBLISH_RETRY_POLICY", {})
            try:
                with Connection(url, transport_options=opcoes) as conexao:  # type: ignore[no-untyped-call]
                    conexao.Producer().publish({}, routing_key="x", retry=True, retry_policy=politica)
            except Exception as erro:
                erros.append(erro)

        inicio = time.monotonic()
        thread = threading.Thread(target=publicar, daemon=True)
        thread.start()
        thread.join(timeout=15)

        assert not thread.is_alive()
    assert time.monotonic() - inicio < 15
    assert [type(erro) for erro in erros] == [OperationalError]
