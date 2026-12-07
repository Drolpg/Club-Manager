"""Regras do push que não dependem do framework (ADR-024; RN-030).

O texto do push é fixo por tipo e aparece na tela de bloqueio: curto e sem nenhuma parte variável. O token de
push é o endereço que o provedor dá ao aparelho; o app o manda como recebeu, sem cortar nada.
"""

import re

TITULO_MAXIMO = 40
TEXTO_MAXIMO = 100

# O provedor não documenta um tamanho máximo; os tokens vistos têm em torno de 160 caracteres. 1024 cabe com
# folga e mantém o índice único do banco dentro do limite de uma linha de índice.
TOKEN_MAXIMO = 1024
_TOKEN = re.compile(r"[A-Za-z0-9_\-:.]+")

CANAL_PEDEM_ACAO = "pedem_acao"
CANAL_INFORMATIVOS = "informativos"


def _texto_curto(valor: str, maximo: int) -> bool:
    return bool(valor) and valor == valor.strip() and len(valor) <= maximo and not set("{}") & set(valor)


def texto_valido(titulo: str, texto: str) -> bool:
    """Título e texto não vazios, sem espaço nas pontas, dentro dos limites e sem chave de formatação."""
    return _texto_curto(titulo, TITULO_MAXIMO) and _texto_curto(texto, TEXTO_MAXIMO)


def token_valido(token: str) -> bool:
    return len(token) <= TOKEN_MAXIMO and _TOKEN.fullmatch(token) is not None


def canal_do_android(*, pede_acao: bool) -> str:
    """O canal do sistema em que o aviso aparece; os IDs são os mesmos no app."""
    return CANAL_PEDEM_ACAO if pede_acao else CANAL_INFORMATIVOS
