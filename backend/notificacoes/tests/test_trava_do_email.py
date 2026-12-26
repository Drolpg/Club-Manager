"""O envio do e-mail trava a linha da notificação: duas execuções ao mesmo tempo mandam um e-mail (RNF-10)."""

import threading

import pytest
from django.core import mail
from django.db import connection

from notificacoes.models import Notificacao, SituacaoDoEmail
from notificacoes.services import email
from tests.apoio import criar_diretor


@pytest.mark.django_db(transaction=True)
def test_duas_execucoes_do_mesmo_email_mandam_um_so() -> None:
    diretor = criar_diretor("bia")
    notificacao = Notificacao.objects.create(
        destinatario_id=diretor.id,
        tipo="teste.trava",
        pede_acao=True,
        titulo="Título",
        texto="Texto",
        item_tipo="usuario",
        item_id=diretor.id,
        caminho="/",
        chave="fato:trava",
        email_situacao=SituacaoDoEmail.PENDENTE,
    )
    mail.outbox.clear()
    barreira = threading.Barrier(2)
    erros: list[BaseException] = []

    def executar() -> None:
        try:
            barreira.wait()
            email.enviar(notificacao.id)
        except BaseException as erro:
            erros.append(erro)
        finally:
            connection.close()

    linhas = [threading.Thread(target=executar) for _ in range(2)]
    for linha in linhas:
        linha.start()
    for linha in linhas:
        linha.join()

    notificacao.refresh_from_db()
    assert erros == []
    assert len(mail.outbox) == 1
    assert (notificacao.email_situacao, notificacao.email_tentativas) == (SituacaoDoEmail.ENVIADO, 1)
