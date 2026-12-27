"""Os dois e-mails de conta (RF-005, RF-010, RF-195): o texto puro de sempre e o mesmo no HTML, com o link."""

from html import unescape
from typing import Any

import pytest
from django.core import mail
from django.utils.html import strip_tags

from acesso.models import Situacao, Usuario
from acesso.services import emails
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
