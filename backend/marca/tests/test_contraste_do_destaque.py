"""O destaque do redesign: tokens derivados pela API, com contraste AA para qualquer cor de clube."""

import itertools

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
_FUNDOS = ("--destaque-fundo", "--destaque-luz")


def _temas(primaria: str) -> dict[str, dict[str, str]]:
    return derivar_temas(primaria, COR_SECUNDARIA_PADRAO, COR_ACENTO_PADRAO).temas


@pytest.mark.parametrize("nome_tema", TEMAS_VALIDOS)
def test_os_textos_do_destaque_tem_contraste_aa_sobre_o_fundo_e_sobre_a_luz(nome_tema: str) -> None:
    for primaria in _GRADE:
        tokens = _temas(primaria)[nome_tema]
        for fundo, texto in itertools.product(
            _FUNDOS, ("--destaque-texto", "--destaque-texto-suave", "--destaque-aviso")
        ):
            razao = razao_de_contraste(tokens[texto], tokens[fundo])
            assert razao >= 4.5, (primaria, texto, fundo, razao)


@pytest.mark.parametrize("nome_tema", TEMAS_VALIDOS)
def test_o_botao_do_destaque_se_distingue_do_fundo_e_tem_texto_legivel(nome_tema: str) -> None:
    for primaria in _GRADE:
        tokens = _temas(primaria)[nome_tema]
        for fundo in _FUNDOS:
            assert razao_de_contraste(tokens["--destaque-acao"], tokens[fundo]) >= 3, (primaria, fundo)
        texto = razao_de_contraste(tokens["--destaque-acao"], tokens["--destaque-texto-sobre-acao"])
        assert texto >= 4.5, (primaria, texto)


@pytest.mark.parametrize("cor", _EXTREMOS)
def test_secundaria_e_acento_extremos_nao_afetam_o_destaque(cor: str) -> None:
    padrao = _temas(COR_PRIMARIA_PADRAO)
    outro = derivar_temas(COR_PRIMARIA_PADRAO, cor, cor).temas
    for nome_tema in TEMAS_VALIDOS:
        for chave, valor in padrao[nome_tema].items():
            if chave.startswith("--destaque-"):
                assert outro[nome_tema][chave] == valor, (nome_tema, chave)


def test_claro_e_escuro_tem_o_mesmo_destaque_tirado_do_tema_escuro() -> None:
    temas = _temas("#C8102E")
    chaves = [chave for chave in temas["claro"] if chave.startswith("--destaque-")]

    assert len(chaves) == 7
    assert {c: temas["claro"][c] for c in chaves} == {c: temas["escuro"][c] for c in chaves}
    assert temas["claro"]["--destaque-fundo"] == temas["escuro"]["--marca-superficie-destaque"]
    assert temas["claro"]["--destaque-acao"] == temas["escuro"]["--marca-primaria"]
    assert temas["claro"]["--destaque-luz"] != temas["claro"]["--destaque-fundo"]


def test_no_tema_neutro_o_destaque_nao_leva_cor_do_clube() -> None:
    vermelho = _temas("#C8102E")["neutro"]
    verde = _temas("#16A34A")["neutro"]
    chaves = [chave for chave in vermelho if chave.startswith("--destaque-")]

    assert len(chaves) == 7
    assert [vermelho[chave] for chave in chaves] == [verde[chave] for chave in chaves]
    assert vermelho["--destaque-luz"] == vermelho["--destaque-fundo"] == "#27272A"
