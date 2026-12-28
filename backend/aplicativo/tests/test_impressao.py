"""A impressão digital da configuração: 64 dígitos hexadecimais, com ou sem dois-pontos (RN-051)."""

import pytest

from aplicativo.domain.impressao import normalizar

CERTA = "ab" * 32


@pytest.mark.parametrize("escrita", [CERTA, CERTA.upper(), ":".join(["AB"] * 32), f"  {CERTA}\n"])
def test_aceita_as_formas_usuais(escrita: str) -> None:
    assert normalizar(escrita) == CERTA


@pytest.mark.parametrize("vazia", ["", "  "])
def test_vazia_deixa_a_publicacao_desligada(vazia: str) -> None:
    assert normalizar(vazia) == ""


@pytest.mark.parametrize("errada", [CERTA[:-1], CERTA + "ab", "zz" * 32, CERTA[:62] + " a", ":" * 64])
def test_recusa_o_que_nao_e_uma_impressao(errada: str) -> None:
    with pytest.raises(ValueError, match="impressão"):
        normalizar(errada)
