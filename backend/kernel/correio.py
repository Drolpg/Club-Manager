"""O envio de todo e-mail do sistema: o texto puro e o mesmo conteúdo em HTML, com a marca do clube (ADR-033).

Quem chama entrega as duas formas: o texto, que nunca depende do HTML, e a `Carta`, com as mesmas partes.
O `kernel` não conhece a marca: `marca` registra a leitura dela ao iniciar (`registrar_marca`). Sem
registro, ou com erro na leitura, vale o visual neutro. Se o HTML não puder ser montado, sai só o texto
puro: um e-mail de senha não deixa de sair por causa da aparência. Só o tipo do erro vai para o log.
"""

import hashlib
import logging
from collections.abc import Callable
from dataclasses import dataclass, replace
from email.message import EmailMessage as MensagemMime
from email.policy import Policy, default

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import transaction
from django.template.loader import render_to_string

logger = logging.getLogger(__name__)

_TEMPLATE = "kernel/email.html"


@dataclass(frozen=True)
class MarcaDoEmail:
    """O que o e-mail usa da marca. As cores já chegam com contraste conferido; o escudo é um PNG pequeno."""

    nome_do_clube: str
    cor: str
    cor_do_texto: str
    cor_do_link: str
    cor_do_link_no_escuro: str
    escudo: bytes | None = None


# As cores padrão de `marca`, que o `kernel` não pode importar; um teste de lá confere que são as mesmas.
MARCA_NEUTRA = MarcaDoEmail(
    nome_do_clube="Club Manager",
    cor="#1D4ED8",
    cor_do_texto="#FFFFFF",
    cor_do_link="#1D4ED8",
    cor_do_link_no_escuro="#688BEB",
)


@dataclass(frozen=True)
class Linha:
    """Um parágrafo, com o rótulo em negrito quando há um; ou um destaque, com o rótulo e o valor."""

    texto: str
    rotulo: str = ""


@dataclass(frozen=True)
class Carta:
    """As partes do HTML. Tudo é texto: o template escapa cada uma. Sem `url`, não há botão."""

    titulo: str
    previa: str
    linhas: tuple[Linha, ...]
    url: str = ""
    botao: str = ""
    destaques: tuple[Linha, ...] = ()
    linhas_finais: tuple[str, ...] = ()
    # Para os e-mails cujo texto fala do "link abaixo", e para quem não consegue tocar no botão.
    mostrar_url: bool = False


type LeituraDaMarca = Callable[[], MarcaDoEmail]

_ler_marca: LeituraDaMarca | None = None


def registrar_marca(leitura: LeituraDaMarca | None) -> None:
    """Chamado por `marca` ao iniciar. `None` volta ao neutro."""
    global _ler_marca
    _ler_marca = leitura


def marca_registrada() -> LeituraDaMarca | None:
    """Só para os testes: a leitura em uso, para devolvê-la no fim."""
    return _ler_marca


class _MensagemComEscudo(EmailMultiAlternatives):
    """Põe o escudo junto do HTML (`multipart/related`), e não como um anexo, que apareceria para baixar."""

    escudo: bytes | None = None
    cid: str = ""

    def message(self, *, policy: Policy | None = None) -> MensagemMime:
        mensagem = super().message(policy=policy or default)
        corpo = mensagem.get_body(preferencelist=("html",))
        if self.escudo and isinstance(corpo, MensagemMime):
            corpo.add_related(self.escudo, maintype="image", subtype="png", cid=f"<{self.cid}>")
        return mensagem


def _marca() -> MarcaDoEmail:
    if _ler_marca is None:
        return MARCA_NEUTRA
    try:
        # O ponto de retorno: um erro do banco aqui não pode invalidar a transação de quem está enviando.
        with transaction.atomic():
            return _ler_marca()
    except Exception as erro:
        logger.warning("A marca não foi lida para o e-mail, que sai com a neutra: %s", type(erro).__name__)
        return MARCA_NEUTRA


def _sem_quebra_no_valor(linha: Linha) -> Linha:
    """Mantém "R$" e o número na mesma linha. Só no HTML: o texto puro fica como veio."""
    return replace(linha, texto=linha.texto.replace("R$ ", "R$\u00a0"))


def _montar_html(carta: Carta, marca: MarcaDoEmail, cid: str) -> str:
    if carta.url and not carta.url.startswith(f"{settings.SITE_URL}/"):
        raise ValueError("O botão do e-mail só leva a um endereço do próprio site.")
    pronta = replace(
        carta,
        linhas=tuple(_sem_quebra_no_valor(linha) for linha in carta.linhas),
        destaques=tuple(_sem_quebra_no_valor(linha) for linha in carta.destaques),
    )
    return render_to_string(
        _TEMPLATE, {"carta": pronta, "marca": marca, "escudo": f"cid:{cid}" if marca.escudo else ""}
    )


def enviar(*, para: str, texto: str, carta: Carta) -> None:
    """Envia as duas formas numa mensagem só. A falha do servidor de e-mail sobe para quem chamou."""
    mensagem = _MensagemComEscudo(subject=carta.titulo, body=texto, to=[para])
    marca = _marca()
    # O mesmo escudo leva o mesmo identificador, e outro escudo, outro.
    cid = f"escudo-{hashlib.sha256(marca.escudo or b'').hexdigest()[:16]}@club-manager"
    try:
        html = _montar_html(carta, marca, cid)
    except Exception as erro:
        logger.warning("O HTML do e-mail não foi montado, e sai só o texto: %s", type(erro).__name__)
    else:
        mensagem.attach_alternative(html, "text/html")
        mensagem.escudo, mensagem.cid = marca.escudo, cid
    mensagem.send()
