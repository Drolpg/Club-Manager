"""O envio dos e-mails nas duas formas (RF-195, ADR-034): o que é escapado, o que sai e o que falha."""

import email.policy
import re
import smtplib
import traceback
from collections.abc import Callable, Iterator
from dataclasses import replace
from io import BytesIO
from typing import Any
from unittest import mock

import pytest
from django.core import mail
from django.db import connection
from PIL import Image

from kernel import correio

pytestmark = pytest.mark.django_db

SITE = "https://clube.exemplo"
TEXTO = "Cobrança “Mensalidade” (R$ 80,00) com vencimento em 10/01/2027.\n\nhttps://clube.exemplo/cobrancas/1"
CARTA = correio.Carta(
    titulo="Nova cobrança disponível",
    previa="Cobrança “Mensalidade” (R$ 80,00) com vencimento em 10/01/2027.",
    linhas=(correio.Linha("Cobrança “Mensalidade” (R$ 80,00) com vencimento em 10/01/2027."),),
    destaques=(correio.Linha("R$ 80,00", rotulo="Valor"), correio.Linha("10/01/2027", rotulo="Vencimento")),
    url=f"{SITE}/cobrancas/1",
    botao="Abrir a cobrança",
)
MARCA = correio.MarcaDoEmail(
    nome_do_clube="Clube <Exemplo>",
    cor="#0B7A3B",
    cor_do_texto="#FFFFFF",
    cor_do_link="#0B7A3B",
    cor_do_link_no_escuro="#4ADE80",
)


def _png() -> bytes:
    saida = BytesIO()
    Image.new("RGB", (2, 2)).save(saida, "PNG")
    return saida.getvalue()


type Registrar = Callable[[correio.LeituraDaMarca | None], None]


@pytest.fixture
def registrar() -> Iterator[Registrar]:
    antes = correio.marca_registrada()
    try:
        yield correio.registrar_marca
    finally:
        correio.registrar_marca(antes)


def _enviar(carta: correio.Carta = CARTA) -> Any:
    mail.outbox.clear()
    correio.enviar(para="bia@exemplo.com", texto=TEXTO, carta=carta)
    [mensagem] = mail.outbox
    return mensagem


def _html(mensagem: Any) -> str:
    [alternativa] = mensagem.alternatives
    assert alternativa.mimetype == "text/html"
    return str(alternativa.content)


def test_a_mensagem_leva_o_texto_puro_inteiro_e_o_html(registrar: Registrar) -> None:
    registrar(lambda: MARCA)

    mensagem = _enviar()

    assert (mensagem.subject, mensagem.to, mensagem.body) == (CARTA.titulo, ["bia@exemplo.com"], TEXTO)
    html = _html(mensagem)
    assert "Nova cobrança disponível</h1>" in html
    assert ">Valor</td>" in html
    assert ">10/01/2027</td>" in html
    assert f'<a href="{SITE}/cobrancas/1"' in html
    assert ">Abrir a cobrança</a>" in html
    assert MARCA.cor in html


def test_o_texto_de_uma_pessoa_e_escapado_em_todas_as_partes(registrar: Registrar) -> None:
    registrar(lambda: MARCA)
    ataque = "<script>alert(1)</script><a href='https://mau.exemplo'>x</a>\" onclick=\"y"
    linha = correio.Linha(ataque, rotulo=ataque)

    html = _html(
        _enviar(
            replace(
                CARTA,
                titulo="Aviso <b>",
                previa=ataque,
                linhas=(linha,),
                destaques=(linha,),
                linhas_finais=(ataque,),
                botao=ataque,
                mostrar_url=True,
            )
        )
    )

    assert "<script" not in html
    assert "<b>" not in html
    assert "Clube &lt;Exemplo&gt;" in html
    assert set(re.findall(r'href="([^"]*)"', html)) == {f"{SITE}/cobrancas/1"}
    assert "href='" not in html
    assert ' onclick="' not in html


def test_o_html_nao_busca_nada_de_fora(registrar: Registrar) -> None:
    registrar(lambda: replace(MARCA, escudo=_png()))

    html = _html(_enviar())

    assert set(re.findall(r"https?://[^\s\"'<]+", html)) == {f"{SITE}/cobrancas/1"}
    assert re.findall(r'src="([^"]*)"', html)[0].startswith("cid:")
    assert "url(" not in html
    assert "@import" not in html


def test_o_escudo_vai_junto_do_html_e_nao_como_anexo(registrar: Registrar) -> None:
    png = _png()
    registrar(lambda: replace(MARCA, escudo=png))

    enviada = _enviar()
    mensagem = enviada.message(policy=email.policy.SMTP)

    assert enviada.attachments == []
    assert mensagem.get_content_type() == "multipart/alternative"
    texto, relacionado = mensagem.iter_parts()
    assert (texto.get_content_type(), relacionado.get_content_type()) == ("text/plain", "multipart/related")
    html, imagem = relacionado.iter_parts()
    assert imagem.get_content_type() == "image/png"
    assert imagem.get_content() == png
    assert imagem.get_content_disposition() == "inline"
    assert f'src="cid:{imagem["Content-ID"].strip("<>")}"' in html.get_content()


def test_sem_escudo_nao_ha_imagem(registrar: Registrar) -> None:
    registrar(lambda: MARCA)

    mensagem = _enviar()

    assert "<img" not in _html(mensagem)
    assert [p.get_content_type() for p in mensagem.message().iter_parts()] == ["text/plain", "text/html"]


def test_sem_marca_registrada_vale_a_neutra(registrar: Registrar) -> None:
    registrar(None)

    html = _html(_enviar())

    assert correio.MARCA_NEUTRA.cor in html
    assert "Club Manager" in html


def test_marca_com_erro_nao_impede_o_email_e_o_log_nao_leva_a_mensagem_do_erro(
    registrar: Registrar, caplog: pytest.LogCaptureFixture
) -> None:
    def _com_erro() -> correio.MarcaDoEmail:
        raise RuntimeError("detalhe-interno")

    registrar(_com_erro)

    assert "Club Manager" in _html(_enviar())
    assert "RuntimeError" in caplog.text
    assert "detalhe-interno" not in caplog.text


def test_erro_do_banco_na_marca_nao_estraga_a_transacao_de_quem_envia(registrar: Registrar) -> None:
    def _consulta_invalida() -> correio.MarcaDoEmail:
        with connection.cursor() as cursor:
            cursor.execute("SELECT * FROM tabela_que_nao_existe")
        return MARCA

    registrar(_consulta_invalida)

    assert "Club Manager" in _html(_enviar())
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
        assert cursor.fetchone() == (1,)


def test_html_com_erro_manda_so_o_texto_puro(registrar: Registrar, caplog: pytest.LogCaptureFixture) -> None:
    registrar(lambda: replace(MARCA, escudo=_png()))

    with mock.patch("kernel.correio.render_to_string", side_effect=ValueError("detalhe-interno")):
        mensagem = _enviar()

    assert mensagem.body == TEXTO
    assert mensagem.alternatives == []
    assert mensagem.message().get_content_type() == "text/plain"
    assert "detalhe-interno" not in caplog.text


@pytest.mark.parametrize(
    "url",
    [
        "https://mau.exemplo/x",
        "https://clube.exemplo.mau.exemplo/x",
        "https://clube.exemplo@mau.exemplo/x",
        "javascript:alert(1)",
    ],
)
def test_link_de_outro_site_nao_vira_botao(url: str) -> None:
    mensagem = _enviar(replace(CARTA, url=url))

    assert mensagem.body == TEXTO
    assert mensagem.alternatives == []


def test_sem_link_nao_ha_botao_e_o_resto_sai_igual() -> None:
    html = _html(_enviar(replace(CARTA, url="", botao="", mostrar_url=True)))

    assert "<a " not in html
    assert "</h1>" in html


def test_o_valor_nao_quebra_de_linha_no_html_e_o_texto_puro_fica_igual() -> None:
    mensagem = _enviar()

    assert "R$\u00a080,00" in _html(mensagem)
    assert "R$ 80,00" not in _html(mensagem).split("</h1>")[1]
    assert mensagem.body == TEXTO


def test_o_endereco_escrito_so_aparece_quando_pedido() -> None:
    assert _html(_enviar()).count(CARTA.url) == 1
    assert _html(_enviar(replace(CARTA, mostrar_url=True))).count(CARTA.url) == 3


@pytest.mark.parametrize("antes_de_falhar", ["nada", "ja_abriu_a_parte_da_imagem"])
def test_a_falha_ao_por_o_escudo_nao_impede_o_envio(
    registrar: Registrar, caplog: pytest.LogCaptureFixture, antes_de_falhar: str
) -> None:
    registrar(lambda: replace(MARCA, escudo=_png()))

    def _falhar(parte: Any, *_args: Any, **_kwargs: Any) -> None:
        if antes_de_falhar != "nada":
            parte.make_related()
        raise ValueError("detalhe-interno")

    with mock.patch("email.message.MIMEPart.add_related", autospec=True, side_effect=_falhar):
        enviada = _enviar()
        mensagem = enviada.message(policy=email.policy.SMTP)

    assert enviada.body == TEXTO
    texto, html = mensagem.iter_parts()
    assert (texto.get_content_type(), html.get_content_type()) == ("text/plain", "text/html")
    # Sai com a marca e o botão, e sem a imagem: um endereço sem o arquivo apareceria quebrado.
    assert MARCA.cor in html.get_content()
    assert ">Abrir a cobrança</a>" in html.get_content()
    assert "<img" not in html.get_content()
    assert "cid:" not in html.get_content()
    assert "ValueError" in caplog.text
    assert "detalhe-interno" not in caplog.text


ENDERECO = "bia@exemplo.com"


@pytest.mark.parametrize(
    ("erro", "passageira"),
    [
        (smtplib.SMTPRecipientsRefused({ENDERECO: (550, b"no such user")}), True),
        (smtplib.SMTPServerDisconnected(f"fora do ar: {ENDERECO}"), True),
        (OSError(f"fora do ar: {ENDERECO}"), True),
        (ValueError(f"endereço inválido: {ENDERECO}"), False),
    ],
)
def test_a_falha_do_envio_sobe_so_com_o_tipo_do_erro(erro: Exception, passageira: bool) -> None:
    with (
        mock.patch("django.core.mail.EmailMultiAlternatives.send", side_effect=erro),
        pytest.raises(correio.FalhaNoEnvio) as falha,
    ):
        correio.enviar(para=ENDERECO, texto=TEXTO, carta=CARTA)

    assert str(falha.value) == type(erro).__name__
    # O rastro inteiro, com os erros ligados a este, é o que o worker escreve no log.
    assert ENDERECO not in "".join(traceback.format_exception(falha.value))
    # As tarefas tentam de novo só o que é de rede ou do servidor.
    assert isinstance(falha.value, smtplib.SMTPException) is passageira


def test_um_endereco_que_nao_cabe_no_cabecalho_tambem_nao_aparece_na_falha() -> None:
    with pytest.raises(correio.FalhaNoEnvio) as falha:
        correio.enviar(para="bia@exemplo.com\nBcc: outra@exemplo.com", texto=TEXTO, carta=CARTA)

    assert "@exemplo.com" not in str(falha.value)
    assert falha.value.__context__ is None
