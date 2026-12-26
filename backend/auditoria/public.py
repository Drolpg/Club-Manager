"""API pública do módulo `auditoria`.

É o único arquivo deste módulo que outros módulos podem importar
(docs/sdd/02-plan.md).
"""

import uuid
from collections.abc import Collection
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from auditoria.models import RegistroDeAuditoria


@dataclass(frozen=True)
class Registro:
    """Um registro de auditoria, para leitura. Não é o modelo persistido."""

    ator_id: uuid.UUID | None
    acao: str
    item_tipo: str
    item_id: uuid.UUID
    justificativa: str
    dados: dict[str, Any]
    criado_em: datetime


def registrar(
    *,
    ator_id: uuid.UUID | None,
    acao: str,
    item_tipo: str,
    item_id: uuid.UUID,
    justificativa: str = "",
    dados: dict[str, Any] | None = None,
) -> None:
    """Grava uma ação relevante. Chame dentro da transação do caso de uso (ADR-003).

    `ator_id` é nulo quando a ação vem do sistema ou de um comando no servidor. `dados` leva só IDs e códigos:
    nunca dado pessoal, senha ou token.
    """
    RegistroDeAuditoria.objects.create(
        ator_id=ator_id,
        acao=acao,
        item_tipo=item_tipo,
        item_id=item_id,
        justificativa=justificativa,
        dados=dados or {},
    )


def historico_do_item(item_tipo: str, item_id: uuid.UUID) -> list[Registro]:
    """Os registros de um item, do mais antigo para o mais novo."""
    return [_registro(r) for r in RegistroDeAuditoria.objects.filter(item_tipo=item_tipo, item_id=item_id)]


def historico_dos_tipos(item_tipos: Collection[str]) -> list[Registro]:
    """Os registros de todos os itens desses tipos, do mais novo para o mais antigo, numa consulta só."""
    registros = RegistroDeAuditoria.objects.filter(item_tipo__in=item_tipos)
    return [_registro(r) for r in registros.order_by("-criado_em", "-id")]


def _registro(modelo: RegistroDeAuditoria) -> Registro:
    return Registro(
        ator_id=modelo.ator_id,
        acao=modelo.acao,
        item_tipo=modelo.item_tipo,
        item_id=modelo.item_id,
        justificativa=modelo.justificativa,
        dados=modelo.dados,
        criado_em=modelo.criado_em,
    )
