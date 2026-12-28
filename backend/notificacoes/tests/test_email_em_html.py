"""O e-mail da notificação em HTML (RF-195): diz o mesmo que o texto puro, com o botão e os destaques."""

import uuid
from collections.abc import Iterator
from html import unescape
from typing import Any
from unittest import mock

import pytest
from django.core import mail
from django.utils.html import strip_tags

from notificacoes import public
from notificacoes.models import Notificacao, NotificacaoImutavel
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _executar_na_hora_o_que_roda_depois_do_commit() -> Iterator[None]:
    with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
        yield


def _enviar(tipo: str, destinatario: Usuario, **mudancas: Any) -> Any:
    dados: dict[str, Any] = {
        "titulo": "Solicitação contestada",
        "texto": "Sua solicitação foi contestada.",
        "item_tipo": "solicitacao",
        "item_id": uuid.uuid7(),
        "caminho": "/solicitacoes/123",
        "chave": "fato:1",
        **mudancas,
    }
    mail.outbox.clear()
    public.notificar(tipo=tipo, destinatarios=[destinatario.id], **dados)
    [mensagem] = mail.outbox
    return mensagem


def _html(mensagem: Any) -> str:
    [alternativa] = mensagem.alternatives
    return str(alternativa.content)


def _visivel(mensagem: Any) -> str:
    """O texto que a pessoa lê no HTML, a partir do título."""
    corpo = _html(mensagem).split("<h1", 1)[1]
    return " ".join(unescape(strip_tags("<h1" + corpo)).replace("\u00a0", " ").split())


def test_as_partes_do_texto_viram_paragrafos_sem_mudar_nenhuma_palavra(
    tipos_de_teste: tuple[str, str], diretor: Usuario
) -> None:
    texto = (
        "Sua solicitação “Uniformes” foi contestada para ajustes: corrija e reenvie. "
        "Motivo: Valor acima do necessário. Teto sugerido: R$ 900,00. Mensagem: Veja o fornecedor antigo."
    )

    mensagem = _enviar(tipos_de_teste[0], diretor, texto=texto)

    assert texto in _visivel(mensagem)
    for rotulo in ("Motivo:", "Teto sugerido:", "Mensagem:"):
        assert f"<strong>{rotulo}</strong>" in _html(mensagem)
    assert mensagem.body == f"{texto}\n\nhttps://clube.exemplo/solicitacoes/123"


@pytest.mark.parametrize(
    "texto",
    [
        "Motivo: no começo não separa.",
        "Mensagem: a pessoa escreveu Motivo: aqui também. Motivo: e aqui.",
        "Termina no rótulo. Motivo: ",
        "Linha com\nquebra. Mensagem: <b>negrito</b> & “aspas”",
        "",
    ],
)
def test_nenhum_texto_se_perde_no_html(tipos_de_teste: tuple[str, str], diretor: Usuario, texto: str) -> None:
    visivel = _visivel(_enviar(tipos_de_teste[0], diretor, texto=texto))

    assert " ".join(texto.split()) in visivel


@pytest.mark.parametrize(
    ("item_tipo", "botao"),
    [
        ("cobranca", "Abrir a cobrança"),
        ("solicitacao", "Abrir a solicitação"),
        ("saida", "Abrir a saída"),
        ("evento", "Abrir o evento"),
        ("comunicado", "Abrir o comunicado"),
        ("conta_propria", "Abrir no site"),
    ],
)
def test_o_botao_diz_o_que_abre(
    tipos_de_teste: tuple[str, str], diretor: Usuario, item_tipo: str, botao: str
) -> None:
    html = _html(_enviar(tipos_de_teste[0], diretor, item_tipo=item_tipo, caminho="/algum/lugar"))

    assert f">{botao}</a>" in html
    assert html.count('href="https://clube.exemplo/algum/lugar"') == 1
    assert "token" not in html


def test_os_destaques_aparecem_no_html_e_ficam_gravados(
    tipos_de_teste: tuple[str, str], diretor: Usuario
) -> None:
    destaques = [public.Destaque("Valor", "R$ 80,00"), public.Destaque("Vencimento", "10/01/2027")]

    mensagem = _enviar(tipos_de_teste[0], diretor, destaques=destaques)

    assert "Valor R$ 80,00 Vencimento 10/01/2027" in _visivel(mensagem)
    assert "Vencimento" not in mensagem.body
    notificacao = Notificacao.objects.get()
    assert notificacao.destaques == [
        {"rotulo": "Valor", "valor": "R$ 80,00"},
        {"rotulo": "Vencimento", "valor": "10/01/2027"},
    ]


def test_sem_destaque_o_valor_citado_no_texto_nao_vira_um(
    tipos_de_teste: tuple[str, str], diretor: Usuario
) -> None:
    html = _html(_enviar(tipos_de_teste[0], diretor, texto="Ana questionou: paguei R$ 10,00 a mais."))

    assert ">Valor</td>" not in html


def test_os_destaques_fazem_parte_do_registro_e_nao_mudam(
    tipos_de_teste: tuple[str, str], diretor: Usuario
) -> None:
    _enviar(tipos_de_teste[0], diretor, destaques=[public.Destaque("Valor", "R$ 80,00")])
    notificacao = Notificacao.objects.get()

    notificacao.destaques = []

    with pytest.raises(NotificacaoImutavel):
        notificacao.save()
