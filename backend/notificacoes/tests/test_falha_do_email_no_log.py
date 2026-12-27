"""O erro do servidor de e-mail pode trazer o endereço do destinatário, que não chega ao log."""

import uuid
from smtplib import SMTPRecipientsRefused
from unittest import mock

import pytest

from notificacoes import public, tasks
from notificacoes.models import Notificacao, SituacaoDoEmail
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db


def test_a_recusa_do_servidor_e_tentada_de_novo_e_nao_leva_o_endereco_para_o_log(
    tipos_de_teste: tuple[str, str],
    diretor: Usuario,
    caplog: pytest.LogCaptureFixture,
) -> None:
    public.notificar(
        tipo=tipos_de_teste[0],
        destinatarios=[diretor.id],
        titulo="Cobrança nova",
        texto="Você tem uma cobrança.",
        item_tipo="cobranca",
        item_id=uuid.uuid7(),
        caminho="/cobrancas/1",
        chave="fato:1",
    )
    notificacao = Notificacao.objects.get()
    recusa = SMTPRecipientsRefused({diretor.email: (550, b"no such user")})
    # Como no worker: com a propagação dos testes, o Celery não tentaria de novo nem chamaria `on_failure`.
    conf = tasks.enviar_email.app.conf
    propaga = conf.task_eager_propagates
    conf.task_eager_propagates = False
    try:
        with mock.patch("django.core.mail.EmailMultiAlternatives.send", side_effect=recusa) as envio:
            resultado = tasks.enviar_email.apply(args=[str(notificacao.id)])
    finally:
        conf.task_eager_propagates = propaga

    notificacao.refresh_from_db()
    assert envio.call_count == 5
    assert (notificacao.email_situacao, notificacao.email_tentativas) == (SituacaoDoEmail.FALHOU, 5)
    assert "(tentativa 5): SMTPRecipientsRefused" in caplog.text
    assert diretor.email not in f"{caplog.text} {resultado.traceback} {resultado.result!r}"
