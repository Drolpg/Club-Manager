"""Os e-mails de conta (RF-005, RF-010, RF-182, RF-195): o texto puro de sempre e o mesmo no HTML."""

import logging
from html import unescape
from smtplib import SMTPRecipientsRefused
from typing import Any
from unittest import mock

import pytest
from django.core import mail
from django.utils import timezone
from django.utils.html import strip_tags

from acesso import tasks
from acesso.models import Situacao, SituacaoDaTroca, TrocaDeEmail, Usuario
from acesso.services import correcao, emails
from acesso.tests.conftest import criar_diretor

pytestmark = pytest.mark.django_db


def _enviado() -> Any:
    [mensagem] = mail.outbox
    return mensagem


def _conferir_o_html(mensagem: Any, botao: str) -> None:
    [alternativa] = mensagem.alternatives
    html = str(alternativa.content)
    saudacao, explicacao, link, ressalva = mensagem.body.split("\n\n")
    visivel = unescape(strip_tags(html))
    for parte in (saudacao, explicacao, link, ressalva, botao):
        assert parte in visivel
    # O botão, o endereço escrito e o texto dele: o token não aparece em mais lugar nenhum.
    assert html.count(link) == 3
    assert html.count(link.rsplit("/", 1)[1]) == 3


def test_confirmacao_do_email() -> None:
    usuario = criar_diretor("pendente", Situacao.AGUARDANDO_VERIFICACAO)
    mail.outbox.clear()

    emails.enviar_verificacao(usuario.id)

    mensagem = _enviado()
    assert (mensagem.subject, mensagem.to) == ("Confirme seu e-mail no Club Manager", [usuario.email])
    link = mensagem.body.split("\n\n")[2]
    assert link.startswith("https://clube.exemplo/verificar/")
    assert mensagem.body == (
        f"Olá, {usuario.nome}.\n\n"
        "Para concluir o seu cadastro no Club Manager, confirme o seu e-mail abrindo o link abaixo. "
        "Ele vale por 24 horas.\n\n"
        f"{link}\n\n"
        "Se você não pediu este cadastro, ignore esta mensagem."
    )
    _conferir_o_html(mensagem, "Confirmar o e-mail")


def test_nova_senha(diretor: Usuario) -> None:
    mail.outbox.clear()

    emails.enviar_recuperacao(diretor.id)

    mensagem = _enviado()
    assert (mensagem.subject, mensagem.to) == ("Redefinição de senha no Club Manager", [diretor.email])
    link = mensagem.body.split("\n\n")[2]
    assert link.startswith("https://clube.exemplo/redefinir-senha/")
    assert mensagem.body == (
        f"Olá, {diretor.nome}.\n\n"
        "Recebemos um pedido para redefinir a sua senha no Club Manager. Abra o link abaixo para "
        "escolher uma nova. Ele vale por 1 hora e só funciona uma vez.\n\n"
        f"{link}\n\n"
        "Se não foi você, ignore esta mensagem: a sua senha continua a mesma."
    )
    _conferir_o_html(mensagem, "Escolher nova senha")


def test_o_nome_da_pessoa_vai_escapado(diretor: Usuario) -> None:
    Usuario.objects.filter(pk=diretor.pk).update(nome="Bia <img src=x>")
    mail.outbox.clear()

    emails.enviar_recuperacao(diretor.id)

    html = str(_enviado().alternatives[0].content)
    assert "<img" not in html
    assert "Bia &lt;img src=x&gt;" in html


def _troca(admin: Usuario, diretor: Usuario) -> TrocaDeEmail:
    correcao.pedir_troca_de_email(ator=admin, usuario_id=diretor.id, email="bia@novo.exemplo")
    mail.outbox.clear()
    return TrocaDeEmail.objects.get()


def test_o_link_da_troca_de_email(admin: Usuario, diretor: Usuario) -> None:
    troca = _troca(admin, diretor)

    emails.enviar_link_da_troca(troca.id)

    mensagem = _enviado()
    assert mensagem.to == ["bia@novo.exemplo"]
    assert mensagem.body.split("\n\n")[2].startswith("https://clube.exemplo/confirmar-email/")
    _conferir_o_html(mensagem, "Confirmar o novo e-mail")
    # Pode chegar a um estranho: o HTML também não diz de quem é a conta.
    html = str(mensagem.alternatives[0].content)
    assert diretor.nome not in html
    assert diretor.email not in html


@pytest.mark.parametrize("aviso", ["nome_corrigido", "troca_pedida", "troca_concluida"])
def test_os_avisos_da_conta_dizem_o_mesmo_no_html_e_nao_tem_botao(
    admin: Usuario, diretor: Usuario, aviso: str
) -> None:
    troca = _troca(admin, diretor)
    if aviso == "nome_corrigido":
        emails.avisar_nome_corrigido(diretor.id)
    elif aviso == "troca_pedida":
        emails.avisar_troca_pedida(troca.id)
    else:
        troca.encerrar(SituacaoDaTroca.CONFIRMADA, timezone.now(), email_anterior=diretor.email)
        troca.save()
        emails.avisar_troca_concluida(troca.id)

    mensagem = _enviado()
    html = str(mensagem.alternatives[0].content)
    visivel = unescape(strip_tags(html))
    for paragrafo in (mensagem.subject, *mensagem.body.split("\n\n")):
        assert paragrafo in visivel
    assert "<a " not in html
    assert "bia@novo.exemplo" not in html
    assert diretor.nome not in html


@pytest.mark.parametrize("qual", ["verificacao", "recuperacao", "nome_corrigido"])
def test_a_falha_do_servidor_de_email_nao_leva_o_endereco_para_o_log(
    diretor: Usuario, qual: str, caplog: pytest.LogCaptureFixture
) -> None:
    """Os três da troca de e-mail estão em test_troca_de_email.py."""
    pendente = criar_diretor("pendente", Situacao.AGUARDANDO_VERIFICACAO)
    enviar, usuario = {
        "verificacao": (tasks.enviar_email_de_verificacao, pendente),
        "recuperacao": (tasks.enviar_email_de_recuperacao, diretor),
        "nome_corrigido": (tasks.enviar_email_de_nome_corrigido, diretor),
    }[qual]
    recusa = SMTPRecipientsRefused({usuario.email: (550, b"no such user")})

    with mock.patch("django.core.mail.EmailMultiAlternatives.send", side_effect=recusa):
        try:
            enviar(str(usuario.id))
        except Exception:
            logging.getLogger("worker").exception("a tarefa falhou")

    assert "SMTPRecipientsRefused" in caplog.text
    assert usuario.email not in caplog.text
