"""Regras puras dos estilos do clube: cor parecida com uma cor de situação, nome e contraste.

Os grupos de cores e os limites abaixo saíram de uma medição. Trocar um limite sem medir de novo derruba o
teste.
"""

import functools
import itertools

import pytest

from marca.domain.cores import (
    COR_ACENTO_PADRAO,
    COR_PRIMARIA_PADRAO,
    COR_SECUNDARIA_PADRAO,
    derivar_temas,
    razao_de_contraste,
)
from marca.domain.estilos import (
    CROMA_MINIMO,
    LIMITE_POR_BASE,
    BaseDoEstilo,
    SinalDeSituacao,
    croma,
    normalizar_nome_do_estilo,
    para_oklab,
    sinal_parecido,
    situacao_mais_proxima,
    validar_base_do_estilo,
)

CLARO, ESCURO = BaseDoEstilo.CLARO, BaseDoEstilo.ESCURO
ERRO, AVISO, OK = SinalDeSituacao.ERRO, SinalDeSituacao.AVISO, SinalDeSituacao.OK

_FOLGA_MINIMA = 0.02
_VERMELHOS = ("#C8102E", "#DC2626", "#B91C1C")
_VERDES = ("#11703A", "#16A34A")
_AMBARES = {CLARO: ("#B45309", "#D97706"), ESCURO: ("#F2B705", "#FBBF24")}
_DEVEM_AVISAR = [
    (cor, base, sinal)
    for base in BaseDoEstilo
    for cores, sinal in ((_VERMELHOS, ERRO), (_AMBARES[base], AVISO), (_VERDES, OK))
    for cor in cores
]
_DISTANTES = ("#1D4ED8", "#0369A1", "#6D28D9", "#64748B")
_SEM_MATIZ = ("#000000", "#FFFFFF", "#808080")

_PASSOS = range(0, 256, 0x33)
_GRADE = [f"#{r:02X}{g:02X}{b:02X}" for r, g, b in itertools.product(_PASSOS, _PASSOS, _PASSOS)]


# Valores publicados do OKLab para o branco e as primárias do sRGB, com cinco casas.
@pytest.mark.parametrize(
    ("cor", "publicado"),
    [
        ("#FFFFFF", (1.0, 0.0, 0.0)),
        ("#FF0000", (0.62796, 0.22486, 0.12585)),
        ("#00FF00", (0.86644, -0.23389, 0.17950)),
        ("#0000FF", (0.45201, -0.03246, -0.31153)),
    ],
)
def test_a_conversao_para_oklab_bate_com_os_valores_publicados(
    cor: str, publicado: tuple[float, float, float]
) -> None:
    assert para_oklab(cor) == pytest.approx(publicado, abs=0.00001)


@pytest.mark.parametrize(("cor", "base", "sinal"), _DEVEM_AVISAR)
def test_cor_de_situacao_avisa_a_situacao_certa(cor: str, base: BaseDoEstilo, sinal: SinalDeSituacao) -> None:
    assert sinal_parecido(cor, base) is sinal


@pytest.mark.parametrize("base", BaseDoEstilo)
@pytest.mark.parametrize("cor", [*_DISTANTES, *_SEM_MATIZ])
def test_cor_distante_ou_sem_matiz_nao_avisa(cor: str, base: BaseDoEstilo) -> None:
    assert sinal_parecido(cor, base) is None


def test_o_branco_nao_avisa_por_nao_ter_matiz_e_nao_pela_distancia() -> None:
    """No destaque, a cor de atrasado é um rosa claro, e o branco fica perto dela só por ser claro."""
    _, distancia = situacao_mais_proxima("#FFFFFF", ESCURO)

    assert distancia < LIMITE_POR_BASE[ESCURO]
    assert croma("#FFFFFF") < CROMA_MINIMO


def test_o_corte_do_matiz_separa_o_cinza_puro_do_cinza_azulado() -> None:
    assert CROMA_MINIMO == 0.02
    assert max(croma(cor) for cor in _SEM_MATIZ) < 0.001
    coloridas = {cor for cor, _, _ in _DEVEM_AVISAR} | set(_DISTANTES)
    assert min(croma(cor) for cor in coloridas) == pytest.approx(0.0407, abs=0.0001)


@pytest.mark.parametrize(
    ("base", "limite", "maior_que_avisa", "menor_que_nao_avisa"),
    [(CLARO, 0.07, 0.0339, 0.1348), (ESCURO, 0.11, 0.0868, 0.1742)],
)
def test_o_limite_de_cada_fundo_tem_a_folga_medida(
    base: BaseDoEstilo, limite: float, maior_que_avisa: float, menor_que_nao_avisa: float
) -> None:
    maior = max(situacao_mais_proxima(cor, base)[1] for cor, b, _ in _DEVEM_AVISAR if b is base)
    menor = min(situacao_mais_proxima(cor, base)[1] for cor in _DISTANTES)

    assert LIMITE_POR_BASE[base] == limite
    assert maior == pytest.approx(maior_que_avisa, abs=0.0001)
    assert menor == pytest.approx(menor_que_nao_avisa, abs=0.0001)
    assert limite - maior >= _FOLGA_MINIMA
    assert menor - limite >= _FOLGA_MINIMA


@pytest.mark.parametrize(("base", "avisam"), [(CLARO, 94), (ESCURO, 116)])
def test_quantas_cores_da_grade_avisam(base: BaseDoEstilo, avisam: int) -> None:
    assert len(_GRADE) == 216
    assert sum(sinal_parecido(cor, base) is not None for cor in _GRADE) == avisam


def test_cor_invalida_e_recusada() -> None:
    with pytest.raises(ValueError, match="hexadecimal"):
        sinal_parecido("vermelho", CLARO)


# Nome


@pytest.mark.parametrize(
    ("digitado", "guardado"),
    [
        ("Centenário", "Centenário"),
        ("  Outubro   Rosa  ", "Outubro Rosa"),
        ("Outubro\u00a0\u2003Rosa", "Outubro Rosa"),
        ("Centena\u0301rio", "Centenário"),
        ("7", "7"),
        ("Copa ⚽", "Copa ⚽"),
        ("Claro de lua", "Claro de lua"),
        ("a" * 24, "a" * 24),
        (" " + "a" * 24 + " ", "a" * 24),
        ("<b>Festa</b>", "<b>Festa</b>"),
    ],
)
def test_o_nome_valido_e_guardado_normalizado(digitado: str, guardado: str) -> None:
    assert normalizar_nome_do_estilo(digitado) == guardado


@pytest.mark.parametrize(
    ("nome", "motivo"),
    [
        ("", "Informe"),
        (" \u00a0 ", "Informe"),
        ("a" * 25, "24"),
        ("★ ! ★", "letra ou número"),
        ("\u0301", "letra ou número"),
    ],
)
def test_nome_vazio_longo_ou_so_com_simbolos_e_recusado(nome: str, motivo: str) -> None:
    with pytest.raises(ValueError, match=motivo):
        normalizar_nome_do_estilo(nome)


@pytest.mark.parametrize(
    "invisivel",
    [
        "\n",
        "\t",
        "\x00",
        "\u200b",  # espaço de largura zero
        "\u200d",  # junção de emojis compostos
        "\u202e",  # inverte a direção do texto
        "\u2066",
        "\ufeff",
        "\u2028",
        "\u2029",
        "\ud800",  # metade de um emoji
        "\ue000",  # uso privado
        "\u0378",  # sem atribuição
        "\u034f",
        "\u115f",
        "\u3164",  # letra coreana sem desenho
        "\uffa0",
        "\ufe0f",
        "\u2800",  # braille sem pontos
        "\U000e0100",
    ],
)
@pytest.mark.parametrize("modelo", ["Fes{}ta", "{}Festa", "Festa{}", "Claro{}"])
def test_nome_com_caractere_que_nao_se_ve_e_recusado(invisivel: str, modelo: str) -> None:
    with pytest.raises(ValueError, match="não aparece"):
        normalizar_nome_do_estilo(modelo.format(invisivel))


@pytest.mark.parametrize("nome", ["Claro", "ESCURO", " neutro ", "cLaRo"])
def test_nome_de_tema_e_recusado(nome: str) -> None:
    with pytest.raises(ValueError, match="nome de um tema do sistema"):
        normalizar_nome_do_estilo(nome)


@pytest.mark.parametrize("base", ["claro", "escuro"])
def test_o_fundo_e_claro_ou_escuro(base: str) -> None:
    assert validar_base_do_estilo(base).value == base


@pytest.mark.parametrize("base", ["neutro", "", "Claro", "azul"])
def test_outro_fundo_e_recusado(base: str) -> None:
    with pytest.raises(ValueError, match="Claro ou Escuro"):
        validar_base_do_estilo(base)


# Contraste: o estilo usa a mesma cor como primária e como acento.

_CORES = [*_GRADE, *(cor for cor, _, _ in _DEVEM_AVISAR), *_DISTANTES]
_SUPERFICIES = ("--superficie", "--superficie-sutil", "--cartao-fundo", "--cartao-sutil", "--tela-fundo")
_TEXTOS = ("--texto", "--texto-suave", "--marca-texto-destaque", "--ok", "--aviso", "--erro")
_TEXTOS_SOBRE_COR = (
    ("--texto-sobre-primaria", "--marca-primaria"),
    ("--texto-sobre-primaria", "--marca-primaria-hover"),
    ("--texto-sobre-acento", "--marca-acento"),
    ("--texto-sobre-secundaria", "--marca-secundaria"),
    ("--destaque-texto-sobre-acao", "--destaque-acao"),
    ("--destaque-texto", "--destaque-fundo"),
    ("--destaque-texto-suave", "--destaque-fundo"),
    ("--destaque-ok", "--destaque-fundo"),
    ("--destaque-aviso", "--destaque-fundo"),
    ("--destaque-erro", "--destaque-fundo"),
)
_CONTROLES = ("--marca-primaria", "--marca-acento", "--borda-campo")


@functools.cache
def _tokens(cor: str, base: BaseDoEstilo, secundaria: str = COR_SECUNDARIA_PADRAO) -> dict[str, str]:
    return derivar_temas(cor, secundaria, cor).temas[base.value]


def _conferir_contraste(tokens: dict[str, str], cor: str) -> None:
    for texto, fundo in (*itertools.product(_TEXTOS, _SUPERFICIES), *_TEXTOS_SOBRE_COR):
        assert razao_de_contraste(tokens[texto], tokens[fundo]) >= 4.5, (cor, texto, fundo)
    for controle in _CONTROLES:
        assert razao_de_contraste(tokens[controle], tokens["--superficie"]) >= 3, (cor, controle)


@pytest.mark.parametrize("base", BaseDoEstilo)
def test_qualquer_cor_da_grade_da_leitura(base: BaseDoEstilo) -> None:
    for cor in _CORES:
        _conferir_contraste(_tokens(cor, base), cor)


@pytest.mark.parametrize("base", BaseDoEstilo)
@pytest.mark.parametrize("secundaria", ["#000000", "#FFFFFF", "#FFFF00"])
def test_a_secundaria_extrema_do_clube_nao_tira_a_leitura(base: BaseDoEstilo, secundaria: str) -> None:
    for cor in ("#000000", "#FFFFFF", "#FFFF00", "#00FFFF"):
        _conferir_contraste(_tokens(cor, base, secundaria), cor)


@pytest.mark.parametrize("base", BaseDoEstilo)
def test_as_cores_de_situacao_do_fundo_nao_mudam_com_a_cor_do_estilo(base: BaseDoEstilo) -> None:
    padrao = derivar_temas(COR_PRIMARIA_PADRAO, COR_SECUNDARIA_PADRAO, COR_ACENTO_PADRAO).temas[base.value]
    for cor in ("#C8102E", "#FFFF00", "#000000"):
        tokens = _tokens(cor, base)
        assert [tokens[s] for s in ("--ok", "--aviso", "--erro")] == [
            padrao[s] for s in ("--ok", "--aviso", "--erro")
        ]
