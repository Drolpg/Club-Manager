"""Varredura dos envios pendentes perdidos, no push e no e-mail (RNF-10; ADR-006, ADR-024).

O e-mail e o push são enfileirados depois do commit; se a fila cair antes de a tarefa rodar, o envio fica
pendente. A varredura, agendada, põe de novo na fila o que está pendente há mais de 30 minutos e registra
como falhou o push e o e-mail dos informativos com um dia ou mais. Rodar duas vezes não envia nada em dobro:
repor só enfileira, e o envio confere a situação com a linha travada. Cada rodada trata no máximo
`LIMITE_POR_RODADA` envios por canal; o resto fica para a seguinte.
"""

import logging
from dataclasses import dataclass
from datetime import datetime

from django.utils import timezone

from notificacoes import tasks
from notificacoes.domain.varredura import ESPERA_ANTES_DE_REPOR, Canal, Decisao, decidir
from notificacoes.models import EnvioDePush, MotivoDoPush, Notificacao, SituacaoDoEmail, SituacaoDoPush

logger = logging.getLogger(__name__)

LIMITE_POR_RODADA = 500


@dataclass(frozen=True)
class ResultadoDaVarredura:
    push_repostos: int
    push_falhos: int
    emails_repostos: int
    emails_falhos: int


def _varrer_push(agora: datetime) -> tuple[int, int]:
    repostos = falhos = 0
    pendentes = (
        EnvioDePush.objects.filter(
            situacao=SituacaoDoPush.PENDENTE, criado_em__lt=agora - ESPERA_ANTES_DE_REPOR
        )
        .select_related("notificacao")
        .order_by("criado_em")[:LIMITE_POR_RODADA]
    )
    for envio in list(pendentes):
        decisao = decidir(
            agora=agora, criado_em=envio.criado_em, pede_acao=envio.notificacao.pede_acao, canal=Canal.PUSH
        )
        if decisao is Decisao.FALHAR:
            falhos += EnvioDePush.objects.filter(pk=envio.pk, situacao=SituacaoDoPush.PENDENTE).update(
                situacao=SituacaoDoPush.FALHOU, motivo=MotivoDoPush.FORA_DO_PRAZO
            )
        elif decisao is Decisao.REPOR:
            tasks.enviar_push.delay(str(envio.id))
            repostos += 1
    return repostos, falhos


def _varrer_email(agora: datetime) -> tuple[int, int]:
    repostos = falhos = 0
    pendentes = Notificacao.objects.filter(
        email_situacao=SituacaoDoEmail.PENDENTE, criada_em__lt=agora - ESPERA_ANTES_DE_REPOR
    ).order_by("criada_em")[:LIMITE_POR_RODADA]
    for notificacao in list(pendentes):
        decisao = decidir(
            agora=agora, criado_em=notificacao.criada_em, pede_acao=notificacao.pede_acao, canal=Canal.EMAIL
        )
        if decisao is Decisao.FALHAR:
            falhos += Notificacao.objects.filter(
                pk=notificacao.pk, email_situacao=SituacaoDoEmail.PENDENTE
            ).update(email_situacao=SituacaoDoEmail.FALHOU)
        elif decisao is Decisao.REPOR:
            tasks.enviar_email.delay(str(notificacao.id))
            repostos += 1
    return repostos, falhos


def varrer(*, agora: datetime | None = None) -> ResultadoDaVarredura:
    momento = agora or timezone.now()
    push_repostos, push_falhos = _varrer_push(momento)
    emails_repostos, emails_falhos = _varrer_email(momento)
    resultado = ResultadoDaVarredura(push_repostos, push_falhos, emails_repostos, emails_falhos)
    # Só contagens: nenhum ID de pessoa nem conteúdo.
    logger.info(
        "Varredura dos envios pendentes: push %d repostos e %d falhos; e-mail %d repostos e %d falhos",
        push_repostos,
        push_falhos,
        emails_repostos,
        emails_falhos,
    )
    return resultado
