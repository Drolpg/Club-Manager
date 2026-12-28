"""E-mail de uma notificação. É chamado pela tarefa, depois do commit.

O título vai no assunto e, no corpo, o texto e o link do item no site, em texto puro e em HTML com a marca
do clube, que diz o mesmo (RF-195). O link exige login e não leva token (regra 13). Nenhum dado pessoal
além do que o texto já diz, e nada disso vai para o log.
"""

import logging
import re
import uuid

from django.conf import settings
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from acesso import public as acesso
from kernel import correio
from notificacoes.models import Notificacao, SituacaoDoEmail

logger = logging.getLogger(__name__)


# O botão diz o que abre. Os itens fora daqui, como a conta e o cadastro, levam o texto geral.
_BOTAO = {
    "cobranca": "Abrir a cobrança",
    "comunicado": "Abrir o comunicado",
    "evento": "Abrir o evento",
    "saida": "Abrir a saída",
    "solicitacao": "Abrir a solicitação",
}
_BOTAO_GERAL = "Abrir no site"

# As partes que os textos dos avisos escrevem assim. Se uma pessoa escrever igual, o efeito é só outra linha.
_PARTES = re.compile(r" (?=(?:Motivo|Teto sugerido|Mensagem): )")


def _endereco(notificacao: Notificacao) -> str:
    return f"{settings.SITE_URL}{notificacao.caminho}"


def _linhas(texto: str) -> tuple[correio.Linha, ...]:
    """Cada parte com nome começa um parágrafo. Nenhuma palavra muda, sai ou entra."""
    primeira, *partes = _PARTES.split(texto)
    linhas = [correio.Linha(primeira)]
    for parte in partes:
        rotulo, resto = parte.split(": ", 1)
        linhas.append(correio.Linha(resto, rotulo=rotulo))
    return tuple(linhas)


def _carta(notificacao: Notificacao) -> correio.Carta:
    return correio.Carta(
        titulo=notificacao.titulo,
        previa=notificacao.texto,
        linhas=_linhas(notificacao.texto),
        destaques=tuple(correio.Linha(d["valor"], rotulo=d["rotulo"]) for d in notificacao.destaques),
        url=_endereco(notificacao),
        botao=_BOTAO.get(notificacao.item_tipo, _BOTAO_GERAL),
    )


def _enviar_travado(notificacao_id: uuid.UUID) -> None:
    notificacao = Notificacao.objects.select_for_update().filter(pk=notificacao_id).first()
    if notificacao is None or notificacao.email_situacao != SituacaoDoEmail.PENDENTE:
        return
    notificacao.email_tentativas += 1
    destinatario = acesso.usuario_por_id(notificacao.destinatario_id)
    if destinatario is None or not destinatario.ativo:
        # Quem saiu do clube depois do aviso não recebe e-mail (regra 7).
        notificacao.email_situacao = SituacaoDoEmail.DISPENSADO
        notificacao.save(update_fields=["email_situacao", "email_tentativas"])
        return
    correio.enviar(
        para=destinatario.email,
        texto=f"{notificacao.texto}\n\n{_endereco(notificacao)}",
        carta=_carta(notificacao),
    )
    notificacao.email_situacao = SituacaoDoEmail.ENVIADO
    notificacao.email_enviado_em = timezone.now()
    notificacao.save(update_fields=["email_situacao", "email_enviado_em", "email_tentativas"])


def enviar(notificacao_id: uuid.UUID) -> None:
    """Envia o e-mail de uma notificação pendente. Idempotente: só a situação `PENDENTE` é enviada.

    A linha fica travada durante o envio: uma segunda execução (a varredura junto com a tarefa) espera e
    encontra a situação já gravada. Toda chamada que chega ao envio conta uma tentativa. Se o servidor falhar,
    a transação é desfeita, a tentativa é gravada numa atualização própria e a exceção sobe para a tarefa
    tentar de novo.
    """
    try:
        with transaction.atomic():
            _enviar_travado(notificacao_id)
    except Exception as erro:
        Notificacao.objects.filter(pk=notificacao_id, email_situacao=SituacaoDoEmail.PENDENTE).update(
            email_tentativas=F("email_tentativas") + 1
        )
        tentativas = (
            Notificacao.objects.filter(pk=notificacao_id).values_list("email_tentativas", flat=True).first()
        )
        # Só o ID e o tipo do erro, que é tudo o que a `FalhaNoEnvio` traz.
        logger.warning(
            "Falha ao enviar o e-mail da notificação %s (tentativa %s): %s",
            notificacao_id,
            tentativas,
            erro if isinstance(erro, correio.FalhaNoEnvio) else type(erro).__name__,
        )
        raise


def registrar_falha(notificacao_id: uuid.UUID) -> None:
    """Grava `FALHOU` quando a tarefa desistiu. A notificação continua na caixa do destinatário."""
    Notificacao.objects.filter(pk=notificacao_id, email_situacao=SituacaoDoEmail.PENDENTE).update(
        email_situacao=SituacaoDoEmail.FALHOU
    )
