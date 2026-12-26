"""Regras puras dos estilos do clube: o nome, o fundo e a cor parecida com uma cor de situação."""

import math
import re
import unicodedata
from enum import StrEnum

from marca.domain.cores import (
    COR_SECUNDARIA_PADRAO,
    TEMAS_VALIDOS,
    _canal_linear,
    _hex_para_rgb,
    derivar_temas,
)

TAMANHO_MAXIMO_DO_NOME = 24


class BaseDoEstilo(StrEnum):
    """O tema em que o estilo se apoia, e para onde a tela volta se ele for desativado."""

    CLARO = "claro"
    ESCURO = "escuro"


class SinalDeSituacao(StrEnum):
    """As situações que têm cor própria: atrasado, a vencer e pago."""

    ERRO = "ERRO"
    AVISO = "AVISO"
    OK = "OK"


# Medidos com cores de referência, com folga de pelo menos 0,02 de cada lado. São dois porque as cores de
# situação do fundo escuro são mais claras, e a cor da marca fica mais longe delas mesmo com o mesmo matiz.
LIMITE_POR_BASE = {BaseDoEstilo.CLARO: 0.07, BaseDoEstilo.ESCURO: 0.11}
# Abaixo disto a cor é branco, preto ou cinza: não se confunde com vermelho, âmbar nem verde.
CROMA_MINIMO = 0.02
# O que confunde é mais o matiz que o tom.
_PESO_DO_BRILHO = 0.5

_TOKEN_NO_FUNDO = {
    SinalDeSituacao.ERRO: "--erro",
    SinalDeSituacao.AVISO: "--aviso",
    SinalDeSituacao.OK: "--ok",
}
_TOKEN_NO_DESTAQUE = {
    SinalDeSituacao.ERRO: "--destaque-erro",
    SinalDeSituacao.AVISO: "--destaque-aviso",
    SinalDeSituacao.OK: "--destaque-ok",
}

_SEPARADORES_DE_LINHA = ("Zl", "Zp")
# Não têm desenho, mas o Unicode os classifica como letra, acento ou símbolo.
_SEM_DESENHO = re.compile(
    "[\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180d\u180f\u2800\u3164\ufe00-\ufe0f\uffa0\U000e0100-\U000e01ef]"
)


def para_oklab(cor: str) -> tuple[float, float, float]:
    """Converte `#RRGGBB` para OKLab: brilho, verde-vermelho e azul-amarelo."""
    r, g, b = (_canal_linear(canal) for canal in _hex_para_rgb(cor))
    longo = math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    medio = math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    curto = math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    return (
        0.2104542553 * longo + 0.7936177850 * medio - 0.0040720468 * curto,
        1.9779984951 * longo - 2.4285922050 * medio + 0.4505937099 * curto,
        0.0259040371 * longo + 0.7827717662 * medio - 0.8086757660 * curto,
    )


def croma(cor: str) -> float:
    """Quanto matiz a cor tem no OKLab: zero no branco, no preto e no cinza."""
    _, a, b = para_oklab(cor)
    return math.hypot(a, b)


def _distancia(cor_a: str, cor_b: str) -> float:
    brilho_a, a_a, b_a = para_oklab(cor_a)
    brilho_b, a_b, b_b = para_oklab(cor_b)
    return math.hypot((brilho_a - brilho_b) * _PESO_DO_BRILHO, a_a - a_b, b_a - b_b)


def situacao_mais_proxima(cor: str, base: BaseDoEstilo) -> tuple[SinalDeSituacao, float]:
    """A situação de cor mais próxima e a distância, entre as cores que aparecem juntas na tela.

    São dois lugares: o fundo do estilo e o bloco de destaque, que é escuro nos dois fundos.
    """
    # A secundária do clube não entra: nenhuma das cores comparadas depende dela.
    temas = derivar_temas(cor, COR_SECUNDARIA_PADRAO, cor).temas
    tokens = temas[base.value]
    no_fundo = tokens["--marca-texto-destaque"]
    no_destaque = temas["escuro"]["--marca-texto-destaque"]
    distancias = {
        sinal: min(
            _distancia(no_fundo, tokens[_TOKEN_NO_FUNDO[sinal]]),
            _distancia(no_destaque, tokens[_TOKEN_NO_DESTAQUE[sinal]]),
        )
        for sinal in SinalDeSituacao
    }
    mais_proxima = min(distancias, key=distancias.__getitem__)
    return mais_proxima, distancias[mais_proxima]


def sinal_parecido(cor: str, base: BaseDoEstilo) -> SinalDeSituacao | None:
    """A situação com que a cor do estilo pode ser confundida, ou nada."""
    if croma(cor) < CROMA_MINIMO:
        return None
    sinal, distancia = situacao_mais_proxima(cor, base)
    return sinal if distancia < LIMITE_POR_BASE[base] else None


def _aparece(caractere: str) -> bool:
    categoria = unicodedata.category(caractere)
    return not (
        categoria.startswith("C") or categoria in _SEPARADORES_DE_LINHA or _SEM_DESENHO.match(caractere)
    )


def normalizar_nome_do_estilo(nome: str) -> str:
    """Junta os espaços repetidos e recusa o nome vazio, longo, invisível ou igual ao de um tema."""
    if not isinstance(nome, str):
        raise ValueError("Nome do estilo inválido.")
    composto = unicodedata.normalize("NFC", nome)
    if not all(_aparece(caractere) for caractere in composto):
        raise ValueError("O nome tem um caractere que não aparece na tela. Digite de novo.")
    limpo = " ".join(composto.split())
    if not limpo:
        raise ValueError("Informe o nome do estilo.")
    if len(limpo) > TAMANHO_MAXIMO_DO_NOME:
        raise ValueError(f"O nome deve ter no máximo {TAMANHO_MAXIMO_DO_NOME} caracteres.")
    if not any(caractere.isalnum() for caractere in limpo):
        raise ValueError("O nome deve ter ao menos uma letra ou número.")
    if limpo.casefold() in TEMAS_VALIDOS:
        raise ValueError("Este é o nome de um tema do sistema. Escolha outro.")
    return limpo


def validar_base_do_estilo(base: str) -> BaseDoEstilo:
    """Exige `claro` ou `escuro`: o neutro não leva a cor do clube e não serve de fundo."""
    try:
        return BaseDoEstilo(base)
    except ValueError:
        raise ValueError("Escolha o fundo: Claro ou Escuro.") from None
