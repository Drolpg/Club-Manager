"""O que fazer com um envio que ficou pendente (RNF-10; ADR-006, ADR-024). Função pura.

Um envio só fica pendente além do tempo da tarefa se a fila o perdeu. Depois de 30 minutos ele volta para a
fila. O push e o e-mail dos informativos com um dia ou mais não saem mais: avisariam tarde demais. O e-mail
do que pede ação sempre volta, porque ele sempre vai.
"""

from datetime import datetime, timedelta
from enum import StrEnum

ESPERA_ANTES_DE_REPOR = timedelta(minutes=30)
PRAZO_DO_PENDENTE = timedelta(hours=24)


class Canal(StrEnum):
    PUSH = "PUSH"
    EMAIL = "EMAIL"


class Decisao(StrEnum):
    ESPERAR = "ESPERAR"
    REPOR = "REPOR"
    FALHAR = "FALHAR"


def decidir(*, agora: datetime, criado_em: datetime, pede_acao: bool, canal: Canal) -> Decisao:
    idade = agora - criado_em
    if idade <= ESPERA_ANTES_DE_REPOR:
        return Decisao.ESPERAR
    vence = canal is Canal.PUSH or not pede_acao
    if vence and idade >= PRAZO_DO_PENDENTE:
        return Decisao.FALHAR
    return Decisao.REPOR
