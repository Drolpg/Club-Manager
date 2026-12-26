"""Testes puros do domínio de cores, contraste WCAG AA e derivação de temas."""

import pytest

from marca.domain.cores import (
    CONTRASTE_MINIMO_AA,
    COR_ACENTO_PADRAO,
    COR_PRIMARIA_PADRAO,
    COR_SECUNDARIA_PADRAO,
    NOME_PADRAO,
    PADRAO_NEUTRO,
    TEMA_PADRAO,
    TEMAS_VALIDOS,
    derivar_temas,
    luminancia_relativa,
    normalizar_hex,
    razao_de_contraste,
    validar_nome_do_clube,
    validar_tema,
)


def test_padrao_neutro_tem_valores_esperados() -> None:
    assert NOME_PADRAO == "Club Manager"
    assert COR_PRIMARIA_PADRAO == "#1D4ED8"
    assert COR_SECUNDARIA_PADRAO == "#334155"
    assert COR_ACENTO_PADRAO == "#0369A1"
    assert TEMA_PADRAO == "claro"
    assert TEMAS_VALIDOS == ("claro", "escuro", "neutro")
    assert PADRAO_NEUTRO.nome_do_clube == "Club Manager"
    assert PADRAO_NEUTRO.cor_primaria == "#1D4ED8"
    assert PADRAO_NEUTRO.cor_secundaria == "#334155"
    assert PADRAO_NEUTRO.cor_acento == "#0369A1"
    assert PADRAO_NEUTRO.tema_padrao == "claro"


@pytest.mark.parametrize(
    ("entrada", "esperado"),
    [
        ("#1d4ed8", "#1D4ED8"),
        ("  #abcdef  ", "#ABCDEF"),
        ("#000000", "#000000"),
        ("#ffffff", "#FFFFFF"),
    ],
)
def test_normalizar_hex_aceita_e_padroniza_maiusculas(entrada: str, esperado: str) -> None:
    assert normalizar_hex(entrada) == esperado


@pytest.mark.parametrize(
    "invalido",
    ["", "1D4ED8", "#123", "#1234567", "#GGGGGG", "red", "#12 456", "rgb(0,0,0)"],
)
def test_normalizar_hex_rejeita_formatos_invalidos(invalido: str) -> None:
    with pytest.raises(ValueError, match="hexadecimal"):
        normalizar_hex(invalido)


@pytest.mark.parametrize("tema", ["claro", "escuro", "neutro"])
def test_validar_tema_aceita_temas_validos(tema: str) -> None:
    assert validar_tema(tema) == tema


@pytest.mark.parametrize("tema_invalido", ["", "alto-contraste", "CLARO", "dark", "azul"])
def test_validar_tema_rejeita_tema_desconhecido(tema_invalido: str) -> None:
    with pytest.raises(ValueError, match="Tema inválido"):
        validar_tema(tema_invalido)


def test_validar_nome_do_clube_remove_espacos_e_valida_tamanho() -> None:
    assert validar_nome_do_clube("  Atlético Central  ") == "Atlético Central"
    assert validar_nome_do_clube("A" * 80) == "A" * 80

    with pytest.raises(ValueError, match="vazio"):
        validar_nome_do_clube("   ")
    with pytest.raises(ValueError, match="80"):
        validar_nome_do_clube("A" * 81)


def test_luminancia_e_razao_de_contraste_wcag() -> None:
    assert luminancia_relativa("#000000") == pytest.approx(0.0, abs=1e-6)
    assert luminancia_relativa("#FFFFFF") == pytest.approx(1.0, abs=1e-6)
    assert razao_de_contraste("#000000", "#FFFFFF") == pytest.approx(21.0, rel=1e-3)
    assert razao_de_contraste("#FFFFFF", "#000000") == pytest.approx(21.0, rel=1e-3)
    assert razao_de_contraste("#1D4ED8", "#1D4ED8") == pytest.approx(1.0, abs=1e-6)


@pytest.mark.parametrize(
    ("primaria", "secundaria", "acento"),
    [
        (COR_PRIMARIA_PADRAO, COR_SECUNDARIA_PADRAO, COR_ACENTO_PADRAO),
        ("#FDE047", "#F3F4F6", "#FEF08A"),
        ("#000000", "#050505", "#0A0A0A"),
        ("#FFFFFF", "#E5E7EB", "#F9FAFB"),
        ("#C8102E", "#111827", "#16A34A"),
    ],
)
def test_derivar_temas_garante_contraste_wcag_aa_nos_tres_temas(
    primaria: str, secundaria: str, acento: str
) -> None:
    resultado = derivar_temas(primaria, secundaria, acento)

    assert set(resultado.temas.keys()) == {"claro", "escuro", "neutro"}
    tokens_esperados = {
        "--fundo",
        "--superficie",
        "--superficie-sutil",
        "--borda",
        "--borda-campo",
        "--texto",
        "--texto-suave",
        "--marca-primaria",
        "--marca-primaria-hover",
        "--texto-sobre-primaria",
        "--marca-secundaria",
        "--texto-sobre-secundaria",
        "--marca-acento",
        "--texto-sobre-acento",
        "--marca-superficie-destaque",
        "--marca-texto-destaque",
        "--ok",
        "--aviso",
        "--erro",
        "--texto-sobre-erro",
        "--destaque-fundo",
        "--destaque-luz",
        "--destaque-texto",
        "--destaque-texto-suave",
        "--destaque-aviso",
        "--destaque-acao",
        "--destaque-texto-sobre-acao",
        "--destaque-ok",
        "--destaque-erro",
        "--destaque-borda",
        "--destaque-filete",
        "--tela-fundo",
        "--tela-luz",
        "--tela-luz-suave",
        "--cartao-fundo",
        "--cartao-sutil",
        "--cartao-borda",
    }

    for nome_tema, tokens in resultado.temas.items():
        assert set(tokens.keys()) == tokens_esperados, nome_tema
        for chave, valor in tokens.items():
            assert normalizar_hex(valor) == valor, (nome_tema, chave)

        assert razao_de_contraste(tokens["--texto"], tokens["--fundo"]) >= CONTRASTE_MINIMO_AA
        assert razao_de_contraste(tokens["--texto"], tokens["--superficie"]) >= CONTRASTE_MINIMO_AA
        assert razao_de_contraste(tokens["--texto"], tokens["--superficie-sutil"]) >= CONTRASTE_MINIMO_AA
        assert (
            razao_de_contraste(tokens["--texto"], tokens["--marca-superficie-destaque"])
            >= CONTRASTE_MINIMO_AA
        )
        assert razao_de_contraste(tokens["--texto-suave"], tokens["--superficie"]) >= CONTRASTE_MINIMO_AA
        assert razao_de_contraste(tokens["--texto-suave"], tokens["--fundo"]) >= CONTRASTE_MINIMO_AA
        assert razao_de_contraste(tokens["--ok"], tokens["--superficie"]) >= CONTRASTE_MINIMO_AA
        assert razao_de_contraste(tokens["--aviso"], tokens["--superficie"]) >= CONTRASTE_MINIMO_AA
        assert razao_de_contraste(tokens["--erro"], tokens["--superficie"]) >= CONTRASTE_MINIMO_AA

        assert (
            razao_de_contraste(tokens["--marca-primaria"], tokens["--texto-sobre-primaria"])
            >= CONTRASTE_MINIMO_AA
        )
        assert (
            razao_de_contraste(tokens["--marca-primaria-hover"], tokens["--texto-sobre-primaria"])
            >= CONTRASTE_MINIMO_AA
        )
        assert razao_de_contraste(tokens["--marca-primaria"], tokens["--superficie"]) >= CONTRASTE_MINIMO_AA
        assert (
            razao_de_contraste(tokens["--marca-secundaria"], tokens["--texto-sobre-secundaria"])
            >= CONTRASTE_MINIMO_AA
        )
        assert razao_de_contraste(tokens["--marca-secundaria"], tokens["--superficie"]) >= CONTRASTE_MINIMO_AA
        assert (
            razao_de_contraste(tokens["--marca-acento"], tokens["--texto-sobre-acento"])
            >= CONTRASTE_MINIMO_AA
        )
        assert razao_de_contraste(tokens["--marca-acento"], tokens["--superficie"]) >= CONTRASTE_MINIMO_AA


def test_derivar_temas_emite_avisos_quando_ajusta_cor_extrema() -> None:
    resultado = derivar_temas("#FFFF00", "#111827", "#0000FF")

    assert len(resultado.avisos) >= 1
    assert any(a.tema == "claro" and a.papel == "primaria" for a in resultado.avisos)
    assert any(a.tema == "neutro" and a.papel == "primaria" for a in resultado.avisos)
    assert all(a.tema in ("claro", "neutro") for a in resultado.avisos)
    for aviso in resultado.avisos:
        assert aviso.papel in ("primaria", "secundaria", "acento")
        assert aviso.cor_original != aviso.cor_ajustada
        assert aviso.contraste >= CONTRASTE_MINIMO_AA


def test_derivar_temas_nao_emite_aviso_no_claro_quando_ja_atende_aa() -> None:
    resultado = derivar_temas("#1E3A8A", "#0F172A", "#0F766E")

    avisos_claro = [a for a in resultado.avisos if a.tema == "claro"]
    assert avisos_claro == []
    assert resultado.temas["claro"]["--marca-primaria"] == "#1E3A8A"
    assert resultado.temas["claro"]["--marca-secundaria"] == "#0F172A"
    assert resultado.temas["claro"]["--marca-acento"] == "#0F766E"


def test_padrao_neutro_garante_contraste_aa_nos_tres_temas_sem_avisos() -> None:
    resultado = derivar_temas(COR_PRIMARIA_PADRAO, COR_SECUNDARIA_PADRAO, COR_ACENTO_PADRAO)

    assert resultado.avisos == ()
    for nome_tema in TEMAS_VALIDOS:
        tokens = resultado.temas[nome_tema]
        superficie = tokens["--superficie"]
        for papel in ("primaria", "secundaria", "acento"):
            cor = tokens[f"--marca-{papel}"]
            texto_sobre = tokens[f"--texto-sobre-{papel}"]
            assert razao_de_contraste(cor, texto_sobre) >= CONTRASTE_MINIMO_AA, (nome_tema, papel)
            assert razao_de_contraste(cor, superficie) >= CONTRASTE_MINIMO_AA, (nome_tema, papel)


@pytest.mark.parametrize(
    ("primaria", "secundaria", "acento"),
    [
        (COR_PRIMARIA_PADRAO, COR_SECUNDARIA_PADRAO, COR_ACENTO_PADRAO),
        ("#FDE047", "#334155", "#CA8A04"),
        ("#15803D", "#14532D", "#EAB308"),
        ("#B91C1C", "#111827", "#DC2626"),
        ("#14091F", "#1E1B4B", "#7C2D12"),
        ("#000000", "#050505", "#0A0A0A"),
        ("#FFFFFF", "#E5E7EB", "#F9FAFB"),
    ],
)
def test_derivar_temas_garante_novos_tokens_de_contraste_em_paletas_extremas(
    primaria: str, secundaria: str, acento: str
) -> None:
    resultado = derivar_temas(primaria, secundaria, acento)

    assert all(a.tema != "escuro" for a in resultado.avisos)
    assert all(a.papel in ("primaria", "secundaria", "acento") for a in resultado.avisos)
    for nome_tema, tokens in resultado.temas.items():
        destaque = tokens["--marca-texto-destaque"]
        assert razao_de_contraste(destaque, tokens["--superficie"]) >= CONTRASTE_MINIMO_AA, nome_tema
        assert razao_de_contraste(destaque, tokens["--superficie-sutil"]) >= CONTRASTE_MINIMO_AA, nome_tema
        assert razao_de_contraste(destaque, tokens["--marca-superficie-destaque"]) >= CONTRASTE_MINIMO_AA, (
            nome_tema
        )
        assert razao_de_contraste(tokens["--texto-sobre-erro"], tokens["--erro"]) >= CONTRASTE_MINIMO_AA, (
            nome_tema
        )
        assert razao_de_contraste(tokens["--ok"], tokens["--superficie-sutil"]) >= CONTRASTE_MINIMO_AA, (
            nome_tema
        )
        assert razao_de_contraste(tokens["--aviso"], tokens["--superficie-sutil"]) >= CONTRASTE_MINIMO_AA, (
            nome_tema
        )
        assert razao_de_contraste(tokens["--erro"], tokens["--superficie-sutil"]) >= CONTRASTE_MINIMO_AA, (
            nome_tema
        )
        assert razao_de_contraste(tokens["--borda-campo"], tokens["--superficie"]) >= 3.0, nome_tema


def test_padrao_neutro_mantem_valores_esperados_dos_novos_tokens() -> None:
    resultado = derivar_temas(COR_PRIMARIA_PADRAO, COR_SECUNDARIA_PADRAO, COR_ACENTO_PADRAO)

    assert resultado.avisos == ()
    assert resultado.temas["claro"]["--texto-sobre-erro"] == "#FFFFFF"
    assert resultado.temas["neutro"]["--texto-sobre-erro"] == "#FFFFFF"
    assert resultado.temas["escuro"]["--texto-sobre-erro"] == "#0F172A"
    assert resultado.temas["claro"]["--borda-campo"] == "#7D8DA1"
    assert resultado.temas["escuro"]["--borda-campo"] == "#64748B"
    assert resultado.temas["neutro"]["--borda-campo"] == "#7B7B85"
