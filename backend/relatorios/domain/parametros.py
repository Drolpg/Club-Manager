"""Validação dos parâmetros dos relatórios, pura (CA-03): o pedido inválido não entra na fila.

O período é um mês (`AAAA-MM`) ou um intervalo `de` e `ate` (datas ISO); a saída é sempre `de` e `ate` em ISO,
para o pedido guardar parâmetros já normalizados. As mensagens citam o formato que a pessoa digita na tela, e
não o da API.
"""

import calendar
import re
from collections.abc import Mapping
from datetime import date
from typing import Any

from kernel.datas import ano_aceito

_MES = re.compile(r"(\d{4})-(\d{2})")
# O fluxo de caixa faz várias consultas por mês, e o worker que o gera é um só.
MAXIMO_DE_MESES = 60


class ParametroInvalido(ValueError):
    def __init__(self, campo: str, mensagem: str) -> None:
        super().__init__(mensagem)
        self.campo = campo
        self.mensagem = mensagem


def _data(campo: str, valor: Any) -> date:
    try:
        dia = date.fromisoformat(str(valor))
    except ValueError:
        dia = None
    if dia is None or not ano_aceito(dia.year):
        raise ParametroInvalido(campo, "Informe uma data válida, no formato dd/mm/aaaa.")
    return dia


def _primeiro_dia(campo: str, valor: Any) -> date:
    encontrado = _MES.fullmatch(str(valor))
    ano, mes = (int(parte) for parte in encontrado.groups()) if encontrado else (0, 0)
    if not ano_aceito(ano) or not 1 <= mes <= 12:
        raise ParametroInvalido(campo, "Informe um mês válido, no formato mm/aaaa.")
    return date(ano, mes, 1)


def _ultimo_dia(inicio: date) -> date:
    return inicio.replace(day=calendar.monthrange(inicio.year, inicio.month)[1])


def _mes(valor: Any, hoje: date) -> tuple[date, date]:
    inicio = _primeiro_dia("mes", valor)
    if inicio > hoje:
        raise ParametroInvalido("mes", "Escolha o mês corrente ou um anterior.")
    return inicio, _ultimo_dia(inicio)


def _sobras(parametros: Mapping[str, Any], aceitos: set[str]) -> None:
    desconhecidas = sorted(set(parametros) - aceitos)
    if desconhecidas:
        raise ParametroInvalido(desconhecidas[0], "Parâmetro desconhecido para este relatório.")


def periodo(parametros: Mapping[str, Any], hoje: date) -> dict[str, str]:
    """Um mês, ou `de` e `ate`. Início depois do fim, ou depois de hoje, é recusado."""
    if "mes" in parametros:
        _sobras(parametros, {"mes"})
        inicio, fim = _mes(parametros["mes"], hoje)
        return {"de": inicio.isoformat(), "ate": fim.isoformat()}
    _sobras(parametros, {"de", "ate"})
    if "de" not in parametros or "ate" not in parametros:
        raise ParametroInvalido("de", "Informe o mês (mm/aaaa) ou o período, com início e fim.")
    inicio, fim = _data("de", parametros["de"]), _data("ate", parametros["ate"])
    if inicio > fim:
        raise ParametroInvalido("ate", "O fim do período vem antes do início.")
    if inicio > hoje:
        raise ParametroInvalido("de", "O período começa depois de hoje.")
    return {"de": inicio.isoformat(), "ate": fim.isoformat()}


def nenhum(parametros: Mapping[str, Any], hoje: date) -> dict[str, str]:
    """Para os relatórios sem parâmetros (inadimplência, meus dados)."""
    _sobras(parametros, set())
    return {}


def periodo_com_pendentes(parametros: Mapping[str, Any], hoje: date) -> dict[str, Any]:
    """O período e a opção "só pendentes" (sim ou não), para a prestação de contas."""
    resto = {chave: valor for chave, valor in parametros.items() if chave != "so_pendentes"}
    so_pendentes = parametros.get("so_pendentes", False)
    if not isinstance(so_pendentes, bool):
        raise ParametroInvalido("so_pendentes", "Use verdadeiro ou falso.")
    return {**periodo(resto, hoje), "so_pendentes": so_pendentes}


def meses(parametros: Mapping[str, Any], hoje: date) -> dict[str, str]:
    """Um intervalo de meses, `de` e `ate` em `AAAA-MM`: do primeiro dia de `de` ao último de `ate`.

    O começo não pode ser depois do mês corrente; o fim pode, porque o previsto inclui vencimentos futuros.
    São até 60 meses, contando os dois.
    """
    _sobras(parametros, {"de", "ate"})
    if "de" not in parametros or "ate" not in parametros:
        raise ParametroInvalido("de", "Informe o mês de início e o de fim (mm/aaaa).")
    inicio = _primeiro_dia("de", parametros["de"])
    fim_inicio = _primeiro_dia("ate", parametros["ate"])
    if fim_inicio < inicio:
        raise ParametroInvalido("ate", "O mês de fim vem antes do de início.")
    if inicio > hoje.replace(day=1):
        raise ParametroInvalido("de", "Escolha o mês corrente ou um anterior para começar.")
    if (fim_inicio.year - inicio.year) * 12 + fim_inicio.month - inicio.month >= MAXIMO_DE_MESES:
        raise ParametroInvalido("ate", f"Escolha um período de até {MAXIMO_DE_MESES} meses.")
    return {"de": inicio.isoformat(), "ate": _ultimo_dia(fim_inicio).isoformat()}


def _um_ano_depois(dia: date) -> date:
    """O mesmo dia no ano seguinte; 29 de fevereiro vira o último do mês."""
    ultimo = calendar.monthrange(dia.year + 1, dia.month)[1]
    return dia.replace(year=dia.year + 1, day=min(dia.day, ultimo))


def limitar_na_tela(normalizados: Mapping[str, Any]) -> None:
    """Na tela, até 12 meses (RN-058): a API monta o relatório na hora, e o arquivo sai do worker."""
    if "ate" not in normalizados:
        return
    de, ate = (date.fromisoformat(str(normalizados[campo])) for campo in ("de", "ate"))
    if ate > _um_ano_depois(de):
        raise ParametroInvalido(
            "ate", "Na tela cabem até 12 meses. Para um período maior, peça o PDF ou o CSV."
        )


def repetir_meses(guardados: Mapping[str, Any]) -> dict[str, str]:
    """Converte datas ISO guardadas de volta para o intervalo AAAA-MM aceito por `meses` (RNF-16)."""
    return {"de": str(guardados["de"])[:7], "ate": str(guardados["ate"])[:7]}
