"""O redesign: tokens da luz, dos cartões e do destaque, com contraste AA para qualquer cor de clube.

A luz é um gradiente que o cliente desenha do centro (o token da luz) até o fundo. Cada texto é medido no pior
ponto em que ele pode ficar, com as medidas do modelo, e não no centro da luz, que cai fora da área de texto.
"""

import functools
import itertools
import math

import pytest

from marca.domain.cores import (
    COR_ACENTO_PADRAO,
    COR_PRIMARIA_PADRAO,
    COR_SECUNDARIA_PADRAO,
    TEMAS_VALIDOS,
    derivar_temas,
    razao_de_contraste,
)

_PASSOS = range(0, 256, 0x33)
_GRADE = [f"#{r:02X}{g:02X}{b:02X}" for r, g, b in itertools.product(_PASSOS, _PASSOS, _PASSOS)]
_EXTREMOS = ["#000000", "#FFFFFF", "#FFFF00", "#00FFFF"]
_AZUL, _VERDE, _VINHO, _OURO = "#1D4ED8", "#11703A", "#8E1537", "#F2B705"
_CORES = [*_GRADE, _AZUL, _VERDE, _VINHO, _OURO, "#14091F"]
_TEXTOS_DO_DESTAQUE = (
    "--destaque-texto",
    "--destaque-texto-suave",
    "--destaque-aviso",
    "--destaque-ok",
    "--destaque-erro",
)
_TEXTOS_DA_TELA = ("--texto", "--texto-suave", "--ok", "--aviso", "--erro", "--marca-texto-destaque")
_NOVOS = {
    "--tela-fundo",
    "--tela-luz",
    "--tela-luz-suave",
    "--cartao-fundo",
    "--cartao-sutil",
    "--cartao-borda",
}


@functools.cache
def _temas(primaria: str) -> dict[str, dict[str, str]]:
    return derivar_temas(primaria, COR_SECUNDARIA_PADRAO, COR_ACENTO_PADRAO).temas


def _canais(cor: str) -> list[int]:
    return [int(cor[i : i + 2], 16) for i in (1, 3, 5)]


def _misturar(fundo: str, cor: str, peso: float) -> str:
    pares = zip(_canais(fundo), _canais(cor), strict=True)
    return "#" + "".join(f"{round(a * (1 - peso) + b * peso):02X}" for a, b in pares)


def _forca(dx: float, dy: float, rx: float, ry: float, alcance: float) -> float:
    """Quanto da luz chega a um ponto, a (dx, dy) do centro de uma elipse que se apaga em `alcance`."""
    return max(0.0, 1 - math.hypot(dx / rx, dy / ry) / alcance)


# O conteúdo do cartão começa a 20 das bordas; a barra e o botão ficam abaixo do número, a 85 ou mais do topo.
_NO_TEXTO_DO_CARTAO = _forca(20, 20, 360, 220, 0.72)
_NA_ACAO_DO_CARTAO = _forca(20, 85, 360, 220, 0.72)


def _pontos_da_tela() -> list[tuple[float, float]]:
    """As forças das duas luzes onde há texto: a 16 dos lados e abaixo da barra de status."""
    pontos = set()
    for largura, altura in ((360, 640), (360, 800), (412, 915)):
        for x, y in itertools.product(range(16, largura - 15, 8), range(24, 400, 8)):
            principal = _forca(x - 0.12 * largura, y + 0.06 * altura, 520, 340, 0.70)
            suave = _forca(x - 1.05 * largura, y - 0.08 * altura, 420, 300, 0.70)
            pontos.add((round(principal, 3), round(suave, 3)))
    # Ficam só os pontos que nenhum outro supera nas duas luzes.
    return [p for p in pontos if not any(q != p and q[0] >= p[0] and q[1] >= p[1] for q in pontos)]


_PONTOS_DA_TELA = _pontos_da_tela()


@pytest.mark.parametrize("nome_tema", TEMAS_VALIDOS)
def test_os_textos_do_destaque_tem_contraste_aa_no_fundo_e_no_pior_ponto_da_luz(nome_tema: str) -> None:
    for primaria in _CORES:
        tokens = _temas(primaria)[nome_tema]
        fundo = tokens["--destaque-fundo"]
        for superficie in (fundo, _misturar(fundo, tokens["--destaque-luz"], _NO_TEXTO_DO_CARTAO)):
            for texto in _TEXTOS_DO_DESTAQUE:
                razao = razao_de_contraste(tokens[texto], superficie)
                assert razao >= 4.5, (primaria, texto, superficie, razao)


@pytest.mark.parametrize("nome_tema", TEMAS_VALIDOS)
def test_o_botao_do_destaque_se_distingue_do_fundo_e_tem_texto_legivel(nome_tema: str) -> None:
    for primaria in _CORES:
        tokens = _temas(primaria)[nome_tema]
        fundo = tokens["--destaque-fundo"]
        for superficie in (fundo, _misturar(fundo, tokens["--destaque-luz"], _NA_ACAO_DO_CARTAO)):
            assert razao_de_contraste(tokens["--destaque-acao"], superficie) >= 3, (primaria, superficie)
        texto = razao_de_contraste(tokens["--destaque-acao"], tokens["--destaque-texto-sobre-acao"])
        assert texto >= 4.5, (primaria, texto)


@pytest.mark.parametrize("nome_tema", TEMAS_VALIDOS)
def test_os_textos_da_tela_tem_contraste_aa_no_fundo_e_nos_piores_pontos_das_luzes(nome_tema: str) -> None:
    for primaria in _CORES:
        tokens = _temas(primaria)[nome_tema]
        fundo = tokens["--tela-fundo"]
        superficies = {fundo}
        for principal, suave in _PONTOS_DA_TELA:
            por_baixo = _misturar(fundo, tokens["--tela-luz-suave"], suave)
            superficies.add(_misturar(por_baixo, tokens["--tela-luz"], principal))
        for superficie, texto in itertools.product(superficies, _TEXTOS_DA_TELA):
            razao = razao_de_contraste(tokens[texto], superficie)
            assert razao >= 4.5, (primaria, texto, superficie, razao)


@pytest.mark.parametrize("nome_tema", TEMAS_VALIDOS)
def test_os_textos_do_cartao_tem_contraste_aa(nome_tema: str) -> None:
    for primaria in _CORES:
        tokens = _temas(primaria)[nome_tema]
        for superficie, texto in itertools.product(("--cartao-fundo", "--cartao-sutil"), _TEXTOS_DA_TELA):
            razao = razao_de_contraste(tokens[texto], tokens[superficie])
            assert razao >= 4.5, (primaria, texto, superficie, razao)


@pytest.mark.parametrize("cor", [_AZUL, _VERDE, _VINHO])
def test_a_luz_e_a_do_modelo_quando_o_contraste_deixa(cor: str) -> None:
    temas = _temas(cor)

    assert temas["escuro"]["--destaque-luz"] == _misturar("#11131C", cor, 0.48)
    assert temas["escuro"]["--tela-luz"] == _misturar("#07080D", cor, 0.42)
    assert temas["claro"]["--tela-luz"] == _misturar("#F3F4FA", cor, 0.14)


def test_a_luz_de_uma_cor_clara_e_a_mais_forte_que_passa() -> None:
    amarelo = "#FFFF00"
    tokens = _temas(amarelo)["escuro"]
    fundo, luz, suave = tokens["--destaque-fundo"], tokens["--destaque-luz"], tokens["--destaque-texto-suave"]
    peso = (_canais(luz)[0] - _canais(fundo)[0]) / (_canais(amarelo)[0] - _canais(fundo)[0])

    assert 0.2 < peso < 0.48
    mais_forte = _misturar(fundo, _misturar(fundo, amarelo, peso + 0.02), _NO_TEXTO_DO_CARTAO)
    assert razao_de_contraste(suave, mais_forte) < 4.5


@pytest.mark.parametrize("cor", ["#000000", "#14091F"])
def test_uma_cor_quase_preta_ainda_acende_a_luz(cor: str) -> None:
    tokens = _temas(cor)["escuro"]

    assert razao_de_contraste(tokens["--destaque-luz"], tokens["--destaque-fundo"]) >= 1.1
    assert razao_de_contraste(tokens["--tela-luz"], tokens["--tela-fundo"]) >= 1.1


@pytest.mark.parametrize("cor", _EXTREMOS)
def test_secundaria_e_acento_extremos_nao_afetam_o_destaque(cor: str) -> None:
    padrao = _temas(COR_PRIMARIA_PADRAO)
    outro = derivar_temas(COR_PRIMARIA_PADRAO, cor, cor).temas
    for nome_tema in TEMAS_VALIDOS:
        for chave, valor in padrao[nome_tema].items():
            if chave.startswith("--destaque-") or chave in _NOVOS:
                assert outro[nome_tema][chave] == valor, (nome_tema, chave)


def test_claro_e_escuro_tem_o_mesmo_destaque_tirado_do_tema_escuro() -> None:
    temas = _temas("#C8102E")
    chaves = [chave for chave in temas["claro"] if chave.startswith("--destaque-")]

    assert len(chaves) == 11
    assert {c: temas["claro"][c] for c in chaves} == {c: temas["escuro"][c] for c in chaves}
    assert temas["claro"]["--destaque-fundo"] == temas["escuro"]["--cartao-fundo"] == "#11131C"
    assert temas["claro"]["--destaque-acao"] == temas["escuro"]["--marca-primaria"]
    assert temas["claro"]["--destaque-luz"] != temas["claro"]["--destaque-fundo"]


def test_no_tema_neutro_nem_a_luz_nem_o_destaque_levam_cor_do_clube() -> None:
    vermelho = _temas("#C8102E")["neutro"]
    verde = _temas("#16A34A")["neutro"]
    chaves = [chave for chave in vermelho if chave.startswith("--destaque-") or chave in _NOVOS]

    assert len(chaves) == 17
    assert [vermelho[chave] for chave in chaves] == [verde[chave] for chave in chaves]
    assert vermelho["--destaque-luz"] == vermelho["--destaque-fundo"] == "#27272A"
    assert vermelho["--tela-luz"] == vermelho["--tela-luz-suave"] == vermelho["--tela-fundo"]


# A API confere o botão com metade da luz do cartão, um pouco mais do que chega ao ponto mais alto dele.
_LUZ_DA_API_NA_ACAO = 0.50


def _cor_cheia_serve(primaria: str, tokens: dict[str, str]) -> bool:
    fundo = tokens["--destaque-fundo"]
    superficies = (
        fundo,
        tokens["--tela-fundo"],
        _misturar(fundo, tokens["--destaque-luz"], _LUZ_DA_API_NA_ACAO),
    )
    letra = max(razao_de_contraste(primaria, "#FFFFFF"), razao_de_contraste(primaria, "#0F172A"))
    return letra >= 4.5 and all(razao_de_contraste(primaria, s) >= 3 for s in superficies)


def test_o_botao_leva_a_cor_cheia_do_clube_sempre_que_ela_passa_e_so_entao() -> None:
    cheias = 0
    for primaria in _CORES:
        tokens = _temas(primaria)["escuro"]
        cheia = _cor_cheia_serve(primaria, tokens)
        cheias += cheia
        assert (tokens["--marca-primaria"] == primaria) == cheia, primaria
        if not cheia:
            assert razao_de_contraste(tokens["--marca-primaria"], tokens["--superficie"]) >= 4.5, primaria

    assert 0 < cheias < len(_CORES)


def test_o_botao_e_o_mesmo_no_tema_escuro_e_no_destaque_com_letra_legivel_ate_pressionado() -> None:
    for primaria in _CORES:
        tokens = _temas(primaria)["escuro"]
        assert tokens["--marca-primaria"] == tokens["--destaque-acao"], primaria
        assert tokens["--texto-sobre-primaria"] == tokens["--destaque-texto-sobre-acao"], primaria
        pressionado = razao_de_contraste(tokens["--marca-primaria-hover"], tokens["--texto-sobre-primaria"])
        assert pressionado >= 4.5, (primaria, pressionado)


def test_uma_cor_viva_que_o_tema_escuro_clareava_fica_cheia_no_botao() -> None:
    tokens = _temas("#CC0099")["escuro"]

    assert tokens["--marca-primaria"] == tokens["--destaque-acao"] == "#CC0099"
    assert tokens["--texto-sobre-primaria"] == "#FFFFFF"
    # O texto na cor do clube continua clareado: a cor cheia não teria contraste para ser lida.
    assert tokens["--marca-texto-destaque"] != "#CC0099"


def test_a_cor_de_texto_do_clube_no_escuro_se_distingue_na_barra_do_saldo() -> None:
    for primaria in _CORES:
        tokens = _temas(primaria)["escuro"]
        fundo = tokens["--destaque-fundo"]
        for superficie in (fundo, _misturar(fundo, tokens["--destaque-luz"], _NA_ACAO_DO_CARTAO)):
            razao = razao_de_contraste(tokens["--marca-texto-destaque"], superficie)
            assert razao >= 3, (primaria, superficie, razao)
