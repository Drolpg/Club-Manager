"""Fronteira com o provedor de push (ADR-024).

O provedor é escolhido por configuração, como o verificador do Google: `PROVEDOR_DE_PUSH` é o caminho em texto
da classe. Sem ele, o push não está configurado, os envios nascem dispensados e nada mais muda. O pedido leva
só o texto fixo do tipo, o canal e o ID da notificação (RN-030).
"""

import uuid
from dataclasses import dataclass
from enum import StrEnum
from typing import Protocol

from django.conf import settings
from django.utils.module_loading import import_string


class TipoDeResultado(StrEnum):
    ACEITO = "ACEITO"
    TOKEN_RECUSADO = "TOKEN_RECUSADO"  # noqa: S105 - é o nome de um resultado, não um segredo


@dataclass(frozen=True)
class PedidoDePush:
    token_de_push: str
    titulo: str
    texto: str
    notificacao_id: uuid.UUID
    canal: str
    pede_acao: bool


class FalhaPassageiraDoPush(Exception):
    """O provedor não aceitou agora (rede, limite, erro dele, credencial recusada): a tarefa tenta de novo."""


class ProvedorDePush(Protocol):
    def enviar(self, pedido: PedidoDePush) -> TipoDeResultado: ...


def configurado() -> bool:
    return bool(getattr(settings, "PROVEDOR_DE_PUSH", None))


def obter_provedor() -> ProvedorDePush | None:
    caminho = getattr(settings, "PROVEDOR_DE_PUSH", None)
    if not caminho:
        return None
    provedor: ProvedorDePush = import_string(caminho)()
    return provedor
