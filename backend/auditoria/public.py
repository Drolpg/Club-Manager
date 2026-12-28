"""API pública do módulo `auditoria`.

É o único arquivo deste módulo que outros módulos podem importar
(docs/sdd/02-plan.md).
"""

import uuid
from collections.abc import Collection
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from django.db.models import Q, QuerySet

from auditoria.models import RegistroDeAuditoria
from kernel.errors import BusinessError


@dataclass(frozen=True)
class Registro:
    """Um registro de auditoria, para leitura. Não é o modelo persistido."""

    id: uuid.UUID
    ator_id: uuid.UUID | None
    acao: str
    item_tipo: str
    item_id: uuid.UUID
    justificativa: str
    dados: dict[str, Any]
    criado_em: datetime


@dataclass(frozen=True)
class PaginaDeRegistros:
    itens: list[Registro]
    tem_mais: bool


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
    return [_registro(r) for r in _dos_tipos(item_tipos)]


def pagina_dos_tipos(
    item_tipos: Collection[str], *, antes: uuid.UUID | None = None, limite: int
) -> PaginaDeRegistros:
    """O mesmo histórico, `limite` registros por vez. `antes` é o ID do último registro já recebido."""
    consulta = _dos_tipos(item_tipos)
    if antes is not None:
        ultimo = consulta.filter(pk=antes).first()
        if ultimo is None:
            # O de outro tipo é tratado como o que não existe: não revela nada.
            raise BusinessError(
                "VALIDATION_ERROR",
                "Os dados enviados são inválidos.",
                status=400,
                details={"antes": ["Registro não encontrado."]},
            )
        consulta = consulta.filter(
            Q(criado_em__lt=ultimo.criado_em) | Q(criado_em=ultimo.criado_em, id__lt=ultimo.id)
        )
    # Um a mais que o pedido, só para saber se ainda há outros depois desta página.
    achados = list(consulta[: limite + 1])
    return PaginaDeRegistros(itens=[_registro(r) for r in achados[:limite]], tem_mais=len(achados) > limite)


def _dos_tipos(item_tipos: Collection[str]) -> QuerySet[RegistroDeAuditoria]:
    return RegistroDeAuditoria.objects.filter(item_tipo__in=item_tipos).order_by("-criado_em", "-id")


def _registro(modelo: RegistroDeAuditoria) -> Registro:
    return Registro(
        id=modelo.id,
        ator_id=modelo.ator_id,
        acao=modelo.acao,
        item_tipo=modelo.item_tipo,
        item_id=modelo.item_id,
        justificativa=modelo.justificativa,
        dados=modelo.dados,
        criado_em=modelo.criado_em,
    )
