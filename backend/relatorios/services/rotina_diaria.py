"""A rotina diária de `relatorios` (CA-08, CA-13, CA-14; ADR-020): expira os arquivos e dá como falha o
pedido que parou de gerar ou que a fila perdeu; no fim, apaga o arquivo que um pedido com falha deixou.

A parte dos presos roda também de hora em hora. Nas duas, `agora` é a hora em que a tarefa entrou na fila, e
não a hora em que ela roda: é o que separa o pedido perdido do que ainda espera a vez (`relatorios/tasks.py`).

Idempotente: cada pedido é tratado na própria transação, travado e com a situação conferida de novo, e a
segunda execução no mesmo dia não muda nada. Só apaga do armazenamento a chave de um relatório, nunca outra.
O erro de um pedido vai para o log e não impede os outros.

A retirada dos arquivos depois de uma anonimização (`retirar_todos`) usa as mesmas peças, fora do horário.
"""

import logging
import re
import uuid
from collections.abc import Callable
from datetime import datetime

from django.core.files.storage import default_storage
from django.db import transaction

from auditoria import public as auditoria
from relatorios.domain.pedido import LIMITE_GERANDO, SituacaoDoPedido
from relatorios.models import PedidoDeRelatorio
from relatorios.services import avisos, pedidos

logger = logging.getLogger(__name__)

# Só o que a geração grava. Defesa em profundidade: uma chave de outro contexto nunca é apagada.
_PASTA = "relatorios"
_CHAVE_DE_RELATORIO = re.compile(r"relatorios/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.(pdf|csv|zip)")


def _apagar_arquivo(chave: str) -> None:
    if _CHAVE_DE_RELATORIO.fullmatch(chave) and default_storage.exists(chave):
        default_storage.delete(chave)


def _expirar(pedido_id: uuid.UUID) -> int:
    with transaction.atomic():
        pedido = pedidos.expirar(pedido_id)
        if pedido is None:
            return 0
        _apagar_arquivo(pedido.arquivo_chave)
        auditoria.registrar(
            ator_id=None,
            acao="RELATORIO_EXPIRADO",
            item_tipo=pedidos.ITEM_TIPO,
            item_id=pedido.id,
            dados={"tipo": pedido.tipo},
        )
        return 1


def _falhar(pedido_id: uuid.UUID, codigo: str) -> int:
    with transaction.atomic():
        pedido = pedidos.falhar(pedido_id, codigo)
        if pedido is None:
            return 0
        avisos.falhou(pedido)
        return 1


def _falhar_parado(pedido_id: uuid.UUID) -> int:
    return _falhar(pedido_id, "PARADO")


def _falhar_por_cadastro_alterado(pedido_id: uuid.UUID) -> int:
    return _falhar(pedido_id, "CADASTRO_ALTERADO")


def _falhar_perdido_na_fila(pedido_id: uuid.UUID) -> int:
    """A rotina assume o pedido, como o worker faria, e o dá como falha na mesma transação.

    O que o worker já pegou não volta, e a tarefa que chegar depois não o acha mais na fila.
    """
    with transaction.atomic():
        if pedidos.iniciar_geracao(pedido_id) is None:
            return 0
        return _falhar_parado(pedido_id)


def _tratar(
    contagem: dict[str, int], etapa: str, ids: list[uuid.UUID], acao: Callable[[uuid.UUID], int]
) -> None:
    for pedido_id in ids:
        try:
            contagem[etapa] += acao(pedido_id)
        except Exception:
            logger.exception(
                "relatorios.rotina_diaria.falhou", extra={"etapa": etapa, "pedido_id": str(pedido_id)}
            )
            contagem["erros"] += 1


def _apagar_arquivos_sem_dono() -> None:
    """O worker que morreu entre gravar o arquivo e concluir deixa um arquivo que nenhum pedido aponta.

    A chave leva o ID do pedido: sai só o arquivo do pedido que falhou, que nunca mais fica pronto.
    """
    try:
        nomes = default_storage.listdir(_PASTA)[1]
    except FileNotFoundError:
        return
    por_pedido: dict[uuid.UUID, list[str]] = {}
    for nome in nomes:
        achado = _CHAVE_DE_RELATORIO.fullmatch(f"{_PASTA}/{nome}")
        if achado:
            por_pedido.setdefault(uuid.UUID(achado[1]), []).append(achado[0])
    falhos = PedidoDeRelatorio.objects.filter(id__in=por_pedido, situacao=SituacaoDoPedido.FALHOU)
    for pedido_id in falhos.values_list("id", flat=True):
        for chave in por_pedido[pedido_id]:
            _apagar_arquivo(chave)
            logger.info("relatorios.rotina_diaria.arquivo_sem_dono", extra={"pedido_id": str(pedido_id)})


def _encerrar_presos(contagem: dict[str, int], agora: datetime) -> None:
    parados = PedidoDeRelatorio.objects.filter(
        situacao=SituacaoDoPedido.GERANDO, iniciado_em__lt=agora - LIMITE_GERANDO
    )
    _tratar(contagem, "parados", list(parados.values_list("id", flat=True)), _falhar_parado)
    perdidos = PedidoDeRelatorio.objects.filter(
        situacao=SituacaoDoPedido.NA_FILA, pedido_em__lt=agora - LIMITE_GERANDO
    )
    _tratar(contagem, "parados", list(perdidos.values_list("id", flat=True)), _falhar_perdido_na_fila)


def encerrar_presos(agora: datetime) -> dict[str, int]:
    """Só o que ocupa o limite de quem pediu: o que parou de gerar e o que a fila perdeu. De hora em hora."""
    contagem = {"parados": 0, "erros": 0}
    _encerrar_presos(contagem, agora)
    return contagem


def retirar_todos() -> dict[str, int]:
    """Expira todo arquivo pronto e dá como falha o que está sendo gerado: os dois podem ter o nome antigo.

    O que ainda espera na fila continua, porque lê os dados só quando começa.
    """
    contagem = {"expirados": 0, "parados": 0, "erros": 0}
    for situacao, etapa, acao in (
        # O que está gerando vem primeiro: o que concluir antes da trava já aparece entre os prontos.
        (SituacaoDoPedido.GERANDO, "parados", _falhar_por_cadastro_alterado),
        (SituacaoDoPedido.PRONTO, "expirados", _expirar),
    ):
        ids = PedidoDeRelatorio.objects.filter(situacao=situacao).values_list("id", flat=True)
        _tratar(contagem, etapa, list(ids), acao)
    return contagem


def executar(agora: datetime) -> dict[str, int]:
    contagem = {"expirados": 0, "parados": 0, "erros": 0}
    vencidos = PedidoDeRelatorio.objects.filter(situacao=SituacaoDoPedido.PRONTO, expira_em__lte=agora)
    _tratar(contagem, "expirados", list(vencidos.values_list("id", flat=True)), _expirar)
    _encerrar_presos(contagem, agora)
    try:
        _apagar_arquivos_sem_dono()
    except Exception:
        logger.exception("relatorios.rotina_diaria.falhou", extra={"etapa": "arquivos_sem_dono"})
        contagem["erros"] += 1
    return contagem
