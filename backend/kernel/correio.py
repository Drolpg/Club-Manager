"""O envio de todo e-mail do sistema: o texto puro e o mesmo conteúdo em HTML, com a marca do clube (ADR-034).

Quem chama entrega as duas formas: o texto, que nunca depende do HTML, e a `Carta`, com as mesmas partes.
O `kernel` não conhece a marca: `marca` registra a leitura dela ao iniciar (`registrar_marca`). Sem
registro, ou com erro na leitura, vale o visual neutro. Se o HTML não puder ser montado, sai só o texto
puro; se só o escudo falhar, sai sem ele: um e-mail de senha não deixa de sair por causa da aparência.

O servidor de e-mail pode pôr o endereço do destinatário no erro. Por isso todo e-mail sai por aqui, e a
falha sobe como `FalhaNoEnvio`, só com o tipo do erro: é o que as tarefas podem escrever no log.
"""

import hashlib
import logging
import smtplib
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


class FalhaNoEnvio(Exception):
    """O e-mail não saiu. Leva só o tipo do erro, sem a mensagem dele, que pode trazer o endereço."""


class FalhaPassageiraNoEnvio(FalhaNoEnvio, smtplib.SMTPException):
    """Falha de rede ou do servidor de e-mail: vale tentar de novo, como em qualquer `SMTPException`."""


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
    """Põe o escudo junto do HTML (`multipart/related`), e não como um anexo, que apareceria para baixar.

    O Django só monta a mensagem ao enviar. Se o escudo falhar ali, ela é montada de novo com o HTML sem ele.
    """

    escudo: bytes | None = None
    cid: str = ""
    html_sem_escudo: str = ""

    def message(self, *, policy: Policy | None = None) -> MensagemMime:
        mensagem = super().message(policy=policy or default)
        if not self.escudo:
            return mensagem
        try:
            corpo = mensagem.get_body(preferencelist=("html",))
            if not isinstance(corpo, MensagemMime):
                raise TypeError("A mensagem não tem a parte em HTML.")
            corpo.add_related(self.escudo, maintype="image", subtype="png", cid=f"<{self.cid}>")
        except Exception as erro:
            logger.warning("O escudo não foi posto no e-mail, que sai sem ele: %s", type(erro).__name__)
            self.escudo = None
            self.alternatives.clear()
            self.attach_alternative(self.html_sem_escudo, "text/html")
            return super().message(policy=policy or default)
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


def _montar(*, para: str, texto: str, carta: Carta) -> _MensagemComEscudo:
    mensagem = _MensagemComEscudo(subject=carta.titulo, body=texto, to=[para])
    marca = _marca()
    try:
        # O mesmo escudo leva o mesmo identificador, e outro escudo, outro.
        cid = f"escudo-{hashlib.sha256(marca.escudo or b'').hexdigest()[:16]}@club-manager"
        html = _montar_html(carta, marca, cid)
        sem_escudo = _montar_html(carta, replace(marca, escudo=None), cid) if marca.escudo else html
    except Exception as erro:
        logger.warning("O HTML do e-mail não foi montado, e sai só o texto: %s", type(erro).__name__)
    else:
        mensagem.attach_alternative(html, "text/html")
        mensagem.escudo, mensagem.cid, mensagem.html_sem_escudo = marca.escudo, cid, sem_escudo
    return mensagem


def enviar(*, para: str, texto: str, carta: Carta) -> None:
    """Envia as duas formas numa mensagem só. Se ela não sair, levanta `FalhaNoEnvio`."""
    falha: FalhaNoEnvio | None = None
    try:
        _montar(para=para, texto=texto, carta=carta).send()
    except Exception as erro:
        # `SMTPException` também é `OSError`.
        tipo = FalhaPassageiraNoEnvio if isinstance(erro, OSError) else FalhaNoEnvio
        falha = tipo(type(erro).__name__)
    # Fora do `except`, para o erro original não ir junto no rastro que o worker escreve no log.
    if falha is not None:
        raise falha
