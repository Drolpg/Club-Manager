"""Ver um relatório na tela (RF-205, RN-058, ADR-036): o mesmo documento do arquivo, sem pedido nem fila.

Quem pode, os parâmetros e o conteúdo são os do catálogo: a tela não tem conta própria. O documento é montado
de novo a cada parte; por isso o período é menor que o do arquivo. Não grava nada, nem na auditoria.
"""

import hashlib
import uuid
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from django.utils import timezone

from relatorios import tipos
from relatorios.domain.documento import Coluna, ItemDoResumo, Tabela, Valor
from relatorios.domain.parametros import limitar_na_tela
from relatorios.erros import campo_invalido
from relatorios.services import leitura, pedidos

LINHAS_POR_PARTE = 100
_MAIOR_LINHA = 1_000_000


@dataclass(frozen=True)
class ParteDaTabela:
    posicao: int
    titulo: str
    colunas: tuple[Coluna, ...]
    linhas: tuple[tuple[Valor, ...], ...]
    a_partir_de: int
    total_de_linhas: int
    versao: str


@dataclass(frozen=True)
class RelatorioNaTela:
    tipo: str
    titulo: str
    parametros: str
    resumo: tuple[ItemDoResumo, ...]
    tabelas: tuple[ParteDaTabela, ...]


def _versao(tabela: Tabela) -> str:
    """Uma marca das linhas todas: a parte seguinte só emenda na anterior se as duas têm a mesma.

    O total não basta: uma linha que sai e outra que entra o deixam igual.
    """
    return hashlib.sha256(repr(tabela.linhas).encode()).hexdigest()


def _parte(posicao: int, tabela: Tabela, a_partir_de: int) -> ParteDaTabela:
    return ParteDaTabela(
        posicao=posicao,
        titulo=tabela.titulo,
        colunas=tabela.colunas,
        linhas=tabela.linhas[a_partir_de : a_partir_de + LINHAS_POR_PARTE],
        a_partir_de=a_partir_de,
        total_de_linhas=len(tabela.linhas),
        versao=_versao(tabela),
    )


def _partes(tabelas: tuple[Tabela, ...], posicao: int | None, a_partir_de: int) -> tuple[ParteDaTabela, ...]:
    if posicao is None:
        return tuple(_parte(n, tabela, 0) for n, tabela in enumerate(tabelas))
    if posicao >= len(tabelas):
        raise campo_invalido("tabela", "Este relatório não tem essa tabela.")
    return (_parte(posicao, tabelas[posicao], a_partir_de),)


def _conferir_a_parte(tabela: int | None, a_partir_de: int | None) -> None:
    if tabela is not None and tabela < 0:
        raise campo_invalido("tabela", "Use a posição de uma das tabelas do relatório.")
    if a_partir_de is None:
        return
    if tabela is None:
        raise campo_invalido("a_partir_de", "Diga também de qual tabela.")
    if not 0 <= a_partir_de <= _MAIOR_LINHA:
        raise campo_invalido("a_partir_de", "Use o número de uma linha, a partir de zero.")


def ver(
    ator_id: uuid.UUID,
    *,
    tipo: str,
    parametros: Mapping[str, Any],
    tabela: int | None = None,
    a_partir_de: int | None = None,
) -> RelatorioNaTela:
    """Todas as tabelas, com o começo de cada uma, ou só uma `tabela`, a partir de uma linha."""
    relatorio = pedidos.tipo_que_pode_gerar(ator_id, tipo)
    if not relatorio.em_tela:
        raise campo_invalido("tipo", "Este relatório só sai em arquivo.")
    _conferir_a_parte(tabela, a_partir_de)
    agora = timezone.now()
    hoje = timezone.localdate(agora)
    normalizados = pedidos.validar(relatorio, parametros, hoje, limitar_na_tela)
    contexto = tipos.Contexto(hoje=hoje, agora=agora, usuario_id=ator_id)
    with leitura.do_mesmo_instante():
        [documento] = relatorio.montar(normalizados, contexto)
    return RelatorioNaTela(
        tipo=relatorio.codigo,
        titulo=documento.titulo,
        parametros=documento.parametros,
        resumo=documento.resumo,
        tabelas=_partes(documento.tabelas, tabela, a_partir_de or 0),
    )
