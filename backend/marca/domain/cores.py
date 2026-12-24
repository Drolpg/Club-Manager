"""Constantes neutras, validação de cores/temas, cálculo WCAG AA e derivação de temas."""

import colorsys
import re
from dataclasses import dataclass

NOME_PADRAO = "Club Manager"
COR_PRIMARIA_PADRAO = "#1D4ED8"
COR_SECUNDARIA_PADRAO = "#334155"
COR_ACENTO_PADRAO = "#0369A1"
TEMA_PADRAO = "claro"
TEMAS_VALIDOS = ("claro", "escuro", "neutro")
CONTRASTE_MINIMO_AA = 4.5
TAMANHO_MAXIMO_NOME = 80

_HEX_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")
_TEXTO_CLARO = "#FFFFFF"
_TEXTO_ESCURO = "#0F172A"


@dataclass(frozen=True)
class PadraoNeutro:
    """Identidade neutra inicial da instalação (BRD-01, ADR-018)."""

    nome_do_clube: str = NOME_PADRAO
    cor_primaria: str = COR_PRIMARIA_PADRAO
    cor_secundaria: str = COR_SECUNDARIA_PADRAO
    cor_acento: str = COR_ACENTO_PADRAO
    tema_padrao: str = TEMA_PADRAO


PADRAO_NEUTRO = PadraoNeutro()


@dataclass(frozen=True)
class AvisoDeContraste:
    """Registro de ajuste automático aplicado para garantir razão de contraste WCAG AA."""

    tema: str
    papel: str
    cor_original: str
    cor_ajustada: str
    contraste: float

    def para_dict(self) -> dict[str, str | float]:
        return {
            "tema": self.tema,
            "papel": self.papel,
            "cor_original": self.cor_original,
            "cor_ajustada": self.cor_ajustada,
            "contraste": self.contraste,
        }


@dataclass(frozen=True)
class TemasDerivados:
    """Tokens CSS derivados para os três temas e lista de ajustes de contraste."""

    temas: dict[str, dict[str, str]]
    avisos: tuple[AvisoDeContraste, ...]


_BASES_DE_TEMA: dict[str, dict[str, str]] = {
    "claro": {
        "--fundo": "#F8FAFC",
        "--superficie": "#FFFFFF",
        "--superficie-sutil": "#F1F5F9",
        "--borda": "#CBD5E1",
        "--borda-campo": "#7D8DA1",
        "--texto": "#0F172A",
        "--texto-suave": "#475569",
        "--ok": "#146C34",
        "--aviso": "#9A4206",
        "--erro": "#B91C1C",
    },
    "escuro": {
        "--fundo": "#0B1120",
        "--superficie": "#111827",
        "--superficie-sutil": "#1E293B",
        "--borda": "#334155",
        "--borda-campo": "#64748B",
        "--texto": "#F8FAFC",
        "--texto-suave": "#CBD5E1",
        "--ok": "#4ADE80",
        "--aviso": "#FBBF24",
        "--erro": "#F87171",
    },
    "neutro": {
        "--fundo": "#F4F4F5",
        "--superficie": "#FFFFFF",
        "--superficie-sutil": "#E4E4E7",
        "--borda": "#D4D4D8",
        "--borda-campo": "#7B7B85",
        "--texto": "#18181B",
        "--texto-suave": "#52525B",
        "--ok": "#126330",
        "--aviso": "#8C3B05",
        "--erro": "#A91919",
    },
}


def normalizar_hex(valor: str) -> str:
    """Valida `#RRGGBB` e devolve em maiúsculas."""
    if not isinstance(valor, str):
        raise ValueError("Cor hexadecimal inválida: informe uma string #RRGGBB.")
    limpo = valor.strip()
    if not _HEX_RE.fullmatch(limpo):
        raise ValueError(f"Cor hexadecimal inválida: {valor!r}. Use o formato #RRGGBB.")
    return limpo.upper()


def validar_tema(tema: str) -> str:
    """Exige um dos temas aceitos (`claro`, `escuro`, `neutro`)."""
    if not isinstance(tema, str):
        raise ValueError("Tema inválido.")
    limpo = tema.strip()
    if limpo not in TEMAS_VALIDOS:
        opcoes = ", ".join(TEMAS_VALIDOS)
        raise ValueError(f"Tema inválido: {tema!r}. Escolha entre: {opcoes}.")
    return limpo


def validar_nome_do_clube(nome: str) -> str:
    """Normaliza espaços e valida que o nome tem entre 1 e 80 caracteres."""
    if not isinstance(nome, str):
        raise ValueError("Nome do clube inválido.")
    limpo = nome.strip()
    if not limpo:
        raise ValueError("O nome do clube não pode ficar vazio.")
    if len(limpo) > TAMANHO_MAXIMO_NOME:
        raise ValueError(f"O nome do clube deve ter no máximo {TAMANHO_MAXIMO_NOME} caracteres.")
    return limpo


def _hex_para_rgb(hex_cor: str) -> tuple[int, int, int]:
    cor = normalizar_hex(hex_cor)
    return int(cor[1:3], 16), int(cor[3:5], 16), int(cor[5:7], 16)


def _rgb_para_hex(r: int, g: int, b: int) -> str:
    rc = max(0, min(255, r))
    gc = max(0, min(255, g))
    bc = max(0, min(255, b))
    return f"#{rc:02X}{gc:02X}{bc:02X}"


def _canal_linear(canal_255: int) -> float:
    srgb = canal_255 / 255.0
    if srgb <= 0.04045:
        return srgb / 12.92
    return float(((srgb + 0.055) / 1.055) ** 2.4)


def luminancia_relativa(hex_cor: str) -> float:
    """Calcula a luminância relativa WCAG 2.1 entre 0.0 e 1.0."""
    r, g, b = _hex_para_rgb(hex_cor)
    return 0.2126 * _canal_linear(r) + 0.7152 * _canal_linear(g) + 0.0722 * _canal_linear(b)


def razao_de_contraste(cor_a: str, cor_b: str) -> float:
    """Razão de contraste WCAG 2.1 entre duas cores `#RRGGBB` (1.0 a 21.0)."""
    lum_a = luminancia_relativa(cor_a)
    lum_b = luminancia_relativa(cor_b)
    clara = max(lum_a, lum_b)
    escura = min(lum_a, lum_b)
    return (clara + 0.05) / (escura + 0.05)


def _escolher_texto_sobre(cor_fundo: str) -> str:
    if razao_de_contraste(cor_fundo, _TEXTO_CLARO) >= razao_de_contraste(cor_fundo, _TEXTO_ESCURO):
        return _TEXTO_CLARO
    return _TEXTO_ESCURO


def _hls_para_hex(h: float, lum: float, sat: float) -> str:
    r, g, b = colorsys.hls_to_rgb(h, max(0.0, min(1.0, lum)), max(0.0, min(1.0, sat)))
    return _rgb_para_hex(round(r * 255), round(g * 255), round(b * 255))


def _hex_para_hls(hex_cor: str) -> tuple[float, float, float]:
    r, g, b = _hex_para_rgb(hex_cor)
    return colorsys.rgb_to_hls(r / 255.0, g / 255.0, b / 255.0)


def _reduzir_saturacao(hex_cor: str, fator: float) -> str:
    h, lum, sat = _hex_para_hls(hex_cor)
    return _hls_para_hex(h, lum, sat * fator)


def _misturar_hex(cor_base: str, cor_mistura: str, peso_mistura: float) -> str:
    r1, g1, b1 = _hex_para_rgb(cor_base)
    r2, g2, b2 = _hex_para_rgb(cor_mistura)
    p = max(0.0, min(1.0, peso_mistura))
    return _rgb_para_hex(
        round(r1 * (1.0 - p) + r2 * p),
        round(g1 * (1.0 - p) + g2 * p),
        round(b1 * (1.0 - p) + b2 * p),
    )


def _atende_aa(cor: str, superficie: str) -> tuple[bool, str, float]:
    texto_sobre = _escolher_texto_sobre(cor)
    c_texto = razao_de_contraste(cor, texto_sobre)
    c_sup = razao_de_contraste(cor, superficie)
    menor = min(c_texto, c_sup)
    return (c_texto >= CONTRASTE_MINIMO_AA and c_sup >= CONTRASTE_MINIMO_AA), texto_sobre, menor


def _calibrar_cor(cor_original: str, cor_entrada_tema: str, superficie: str) -> tuple[str, str, bool, float]:
    ok, texto_sobre, menor = _atende_aa(cor_entrada_tema, superficie)
    if ok:
        return cor_entrada_tema, texto_sobre, False, menor

    h, lum, sat = _hex_para_hls(cor_entrada_tema)
    superficie_clara = luminancia_relativa(superficie) > 0.5

    if superficie_clara:
        baixo, alto = 0.0, lum
        melhor_hex = _hls_para_hex(h, 0.0, sat)
        for _ in range(32):
            meio = (baixo + alto) / 2.0
            candidata = _hls_para_hex(h, meio, sat)
            passou, _, _ = _atende_aa(candidata, superficie)
            if passou:
                melhor_hex = candidata
                baixo = meio
            else:
                alto = meio
    else:
        baixo, alto = lum, 1.0
        melhor_hex = _hls_para_hex(h, 1.0, sat)
        for _ in range(32):
            meio = (baixo + alto) / 2.0
            candidata = _hls_para_hex(h, meio, sat)
            passou, _, _ = _atende_aa(candidata, superficie)
            if passou:
                melhor_hex = candidata
                alto = meio
            else:
                baixo = meio

    _, texto_final, menor_final = _atende_aa(melhor_hex, superficie)
    ajustada = melhor_hex != cor_original
    return melhor_hex, texto_final, ajustada, menor_final


def _derivar_hover(primaria: str, texto_sobre: str, superficie_clara: bool) -> str:
    h, lum, sat = _hex_para_hls(primaria)
    delta = -0.06 if superficie_clara else 0.06
    candidata = _hls_para_hex(h, lum + delta, sat)
    if razao_de_contraste(candidata, texto_sobre) >= CONTRASTE_MINIMO_AA:
        return candidata
    return primaria


def _calibrar_texto_destaque(cor_primaria: str, superficies: tuple[str, ...], texto_fallback: str) -> str:
    """Ajusta a luminância da primária para atingir `>= 4.5:1` sobre todas as superfícies."""
    if all(razao_de_contraste(cor_primaria, sup) >= CONTRASTE_MINIMO_AA for sup in superficies):
        return cor_primaria

    h, lum, sat = _hex_para_hls(cor_primaria)
    superficie_clara = luminancia_relativa(superficies[0]) > 0.5
    baixo, alto = (0.0, lum) if superficie_clara else (lum, 1.0)
    melhor: str | None = None

    for _ in range(32):
        meio = (baixo + alto) / 2.0
        candidata = _hls_para_hex(h, meio, sat)
        passou = all(razao_de_contraste(candidata, sup) >= CONTRASTE_MINIMO_AA for sup in superficies)
        if superficie_clara:
            if passou:
                melhor = candidata
                baixo = meio
            else:
                alto = meio
        elif passou:
            melhor = candidata
            alto = meio
        else:
            baixo = meio

    if melhor is not None:
        return melhor
    extremo = _hls_para_hex(h, 0.0 if superficie_clara else 1.0, sat)
    if all(razao_de_contraste(extremo, sup) >= CONTRASTE_MINIMO_AA for sup in superficies):
        return extremo
    return texto_fallback


# O redesign: as cores de base do modelo. A luz é um gradiente que o cliente desenha do centro até o fundo. O
# peso de cada luz é o do modelo, e só enfraquece quando algum texto sobre ela perderia o AA.
_TELA_E_CARTAO: dict[str, dict[str, str]] = {
    "claro": {
        "--tela-fundo": "#F3F4FA",
        "--cartao-fundo": "#FFFFFF",
        "--cartao-sutil": "#EDEFF7",
        "--cartao-borda": "#E0E3EF",
    },
    "escuro": {
        "--tela-fundo": "#07080D",
        "--cartao-fundo": "#11131C",
        "--cartao-sutil": "#1A1D29",
        "--cartao-borda": "#252938",
    },
    "neutro": {
        "--tela-fundo": "#F4F4F5",
        "--cartao-fundo": "#FFFFFF",
        "--cartao-sutil": "#E4E4E7",
        "--cartao-borda": "#D4D4D8",
    },
}
_LUZ_DA_TELA = {"claro": 0.14, "escuro": 0.42}
_LUZ_SUAVE_DA_TELA = 0.16
_LUZ_DO_DESTAQUE = 0.48
# Quanto de cada luz chega ao ponto mais claro em que há texto ou botão: o centro dela cai fora dessa área.
_LUZ_NO_TEXTO_DA_TELA = 0.75
_LUZ_SUAVE_NO_TEXTO_DA_TELA = 0.90
_LUZ_NO_TEXTO_DO_DESTAQUE = 0.86
_LUZ_NA_ACAO_DO_DESTAQUE = 0.50
_CONTRASTE_MINIMO_NAO_TEXTO = 3.0
# Abaixo disto a luz não se vê: a cor do clube é escura demais, e vale a primária já clareada pelo tema.
_CONTRASTE_DA_LUZ_VISIVEL = 1.1
_TEXTOS_DA_TELA = ("--texto", "--texto-suave", "--ok", "--aviso", "--erro")

_DESTAQUE_FUNDO = "#11131C"
_DESTAQUE_BORDA = "#2C3144"
_DESTAQUE_OK = "#4FE0A0"
_DESTAQUE_ERRO = "#FF8595"
_DESTAQUE_NEUTRO = {
    "--destaque-fundo": "#27272A",
    "--destaque-luz": "#27272A",
    "--destaque-texto": "#F4F4F5",
    "--destaque-texto-suave": "#D4D4D8",
    "--destaque-aviso": "#FBBF24",
    "--destaque-acao": "#F4F4F5",
    "--destaque-texto-sobre-acao": "#18181B",
    "--destaque-ok": "#4FE0A0",
    "--destaque-erro": "#FF8595",
    "--destaque-borda": "#3F3F46",
    "--destaque-filete": "#71717A",
}


@dataclass(frozen=True)
class _Exigencia:
    """Uma cor que fica sobre a luz, quanto da luz chega até ela e o contraste mínimo."""

    cor: str
    alcance: float
    minimo: float = CONTRASTE_MINIMO_AA


def _luz_mais_forte(fundo: str, cor: str, teto: float, exigencias: tuple[_Exigencia, ...]) -> str:
    """O centro da luz com o maior peso, até o teto do modelo, que mantém todos os contrastes."""
    for centesimos in range(round(teto * 100), 0, -1):
        luz = _misturar_hex(fundo, cor, centesimos / 100)
        if all(
            razao_de_contraste(e.cor, _misturar_hex(fundo, luz, e.alcance)) >= e.minimo for e in exigencias
        ):
            return luz
    return fundo


def _cor_da_luz(fundo: str, original: str, calibrada: str, teto: float) -> str:
    acesa = razao_de_contraste(_misturar_hex(fundo, original, teto), fundo) >= _CONTRASTE_DA_LUZ_VISIVEL
    return original if acesa else calibrada


def _derivar_tela(nome_tema: str, base: dict[str, str], primaria: str) -> dict[str, str]:
    """O fundo, as duas luzes e os cartões. O tema neutro não leva cor do clube: fica sem luz."""
    tokens = dict(_TELA_E_CARTAO[nome_tema])
    fundo = tokens["--tela-fundo"]
    if nome_tema not in _LUZ_DA_TELA:
        return {**tokens, "--tela-luz": fundo, "--tela-luz-suave": fundo}
    teto = _LUZ_DA_TELA[nome_tema]
    calibrada = base["--marca-primaria"]

    def exigir(alcance: float) -> tuple[_Exigencia, ...]:
        return tuple(_Exigencia(base[texto], alcance) for texto in _TEXTOS_DA_TELA)

    cor = _cor_da_luz(fundo, primaria, calibrada, teto)
    tokens["--tela-luz"] = _luz_mais_forte(fundo, cor, teto, exigir(_LUZ_NO_TEXTO_DA_TELA))
    tokens["--tela-luz-suave"] = _luz_mais_forte(
        fundo, calibrada, _LUZ_SUAVE_DA_TELA, exigir(_LUZ_SUAVE_NO_TEXTO_DA_TELA)
    )
    return tokens


def _superficies_da_tela(tela: dict[str, str]) -> tuple[str, ...]:
    """Onde um texto pode cair: os cartões, o fundo e o ponto mais aceso de cada luz."""
    fundo = tela["--tela-fundo"]
    return (
        tela["--cartao-fundo"],
        tela["--cartao-sutil"],
        fundo,
        _misturar_hex(fundo, tela["--tela-luz"], _LUZ_NO_TEXTO_DA_TELA),
        _misturar_hex(fundo, tela["--tela-luz-suave"], _LUZ_SUAVE_NO_TEXTO_DA_TELA),
    )


def _escolher_acao(primaria: str, calibrada: str, superficies: tuple[str, ...]) -> tuple[str, str]:
    """A cor do botão no escuro e a da letra dele: a do clube, cheia, se a letra e o botão se distinguem."""
    texto = _escolher_texto_sobre(primaria)
    cheia_serve = razao_de_contraste(primaria, texto) >= CONTRASTE_MINIMO_AA and all(
        razao_de_contraste(primaria, superficie) >= _CONTRASTE_MINIMO_NAO_TEXTO for superficie in superficies
    )
    return (primaria, texto) if cheia_serve else (calibrada, _escolher_texto_sobre(calibrada))


def _derivar_destaque(escuro: dict[str, str], primaria: str) -> dict[str, str]:
    """Os tokens do destaque, tirados do tema escuro já calibrado. A luz leva a cor do clube como ela é."""
    fundo, calibrada, suave = _DESTAQUE_FUNDO, escuro["--marca-primaria"], escuro["--texto-suave"]
    luz = _luz_mais_forte(
        fundo,
        _cor_da_luz(fundo, primaria, calibrada, _LUZ_DO_DESTAQUE),
        _LUZ_DO_DESTAQUE,
        (
            _Exigencia(suave, _LUZ_NO_TEXTO_DO_DESTAQUE),
            _Exigencia(calibrada, _LUZ_NA_ACAO_DO_DESTAQUE, _CONTRASTE_MINIMO_NAO_TEXTO),
        ),
    )
    # O mesmo botão aparece no destaque e, no tema escuro, nos cartões e na tela: `derivar_temas` o repete lá.
    acao, texto_sobre_acao = _escolher_acao(
        primaria,
        calibrada,
        (fundo, escuro["--tela-fundo"], _misturar_hex(fundo, luz, _LUZ_NA_ACAO_DO_DESTAQUE)),
    )
    superficies = (fundo, _misturar_hex(fundo, luz, _LUZ_NO_TEXTO_DO_DESTAQUE))
    brilho = escuro["--marca-texto-destaque"]
    return {
        "--destaque-fundo": fundo,
        "--destaque-luz": luz,
        "--destaque-texto": escuro["--texto"],
        "--destaque-texto-suave": suave,
        "--destaque-aviso": _calibrar_texto_destaque(escuro["--aviso"], superficies, escuro["--texto"]),
        "--destaque-acao": acao,
        "--destaque-texto-sobre-acao": texto_sobre_acao,
        "--destaque-ok": _calibrar_texto_destaque(_DESTAQUE_OK, superficies, escuro["--texto"]),
        "--destaque-erro": _calibrar_texto_destaque(_DESTAQUE_ERRO, superficies, escuro["--texto"]),
        "--destaque-borda": _misturar_hex(_DESTAQUE_BORDA, brilho, 0.30),
        "--destaque-filete": _misturar_hex(fundo, brilho, 0.55),
    }


def derivar_temas(primaria: str, secundaria: str, acento: str) -> TemasDerivados:
    """Deriva os tokens de `claro`, `escuro` e `neutro` garantindo WCAG AA (`>= 4.5:1`)."""
    p_orig = normalizar_hex(primaria)
    s_orig = normalizar_hex(secundaria)
    a_orig = normalizar_hex(acento)

    temas: dict[str, dict[str, str]] = {}
    avisos: list[AvisoDeContraste] = []

    for nome_tema in TEMAS_VALIDOS:
        base = dict(_BASES_DE_TEMA[nome_tema])
        superficie = base["--superficie"]
        superficie_clara = luminancia_relativa(superficie) > 0.5

        entradas: tuple[tuple[str, str, str], ...] = (
            (
                "primaria",
                p_orig,
                _reduzir_saturacao(p_orig, 0.65) if nome_tema == "neutro" else p_orig,
            ),
            ("secundaria", s_orig, s_orig),
            (
                "acento",
                a_orig,
                _reduzir_saturacao(a_orig, 0.65) if nome_tema == "neutro" else a_orig,
            ),
        )

        calibradas: dict[str, tuple[str, str]] = {}
        for papel, cor_original, cor_entrada in entradas:
            cor_final, texto_sobre, houve_ajuste, contraste = _calibrar_cor(
                cor_original, cor_entrada, superficie
            )
            calibradas[papel] = (cor_final, texto_sobre)
            if nome_tema != "escuro" and houve_ajuste and cor_final != cor_entrada:
                avisos.append(
                    AvisoDeContraste(
                        tema=nome_tema,
                        papel=papel,
                        cor_original=cor_original,
                        cor_ajustada=cor_final,
                        contraste=round(contraste, 2),
                    )
                )

        cor_p, txt_p = calibradas["primaria"]
        cor_s, txt_s = calibradas["secundaria"]
        cor_a, txt_a = calibradas["acento"]
        peso_destaque = 0.10 if nome_tema == "claro" else (0.08 if nome_tema == "neutro" else 0.15)

        sup_destaque = _misturar_hex(superficie, cor_p, peso_destaque)
        base["--marca-primaria"] = cor_p
        base["--marca-primaria-hover"] = _derivar_hover(cor_p, txt_p, superficie_clara)
        base["--texto-sobre-primaria"] = txt_p
        base["--marca-secundaria"] = cor_s
        base["--texto-sobre-secundaria"] = txt_s
        base["--marca-acento"] = cor_a
        base["--texto-sobre-acento"] = txt_a
        base["--marca-superficie-destaque"] = sup_destaque
        base["--texto-sobre-erro"] = _escolher_texto_sobre(base["--erro"])
        tela = _derivar_tela(nome_tema, base, p_orig)
        base.update(tela)
        base["--marca-texto-destaque"] = _calibrar_texto_destaque(
            cor_p,
            (superficie, base["--superficie-sutil"], sup_destaque, *_superficies_da_tela(tela)),
            base["--texto"],
        )

        temas[nome_tema] = base

    destaque = _derivar_destaque(temas["escuro"], p_orig)
    temas["claro"].update(destaque)
    temas["escuro"].update(destaque)
    temas["neutro"].update(_DESTAQUE_NEUTRO)
    # Só depois da luz e dos textos, que partem da calibrada: a cor cheia vale para o botão, não para texto.
    acao, texto_sobre_acao = destaque["--destaque-acao"], destaque["--destaque-texto-sobre-acao"]
    temas["escuro"]["--marca-primaria"] = acao
    temas["escuro"]["--marca-primaria-hover"] = _derivar_hover(acao, texto_sobre_acao, superficie_clara=False)
    temas["escuro"]["--texto-sobre-primaria"] = texto_sobre_acao

    return TemasDerivados(temas=temas, avisos=tuple(avisos))
