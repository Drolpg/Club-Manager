"""Testes puros do domínio de ativos de marca: tipos, limites e magic bytes."""

import pytest

from marca.domain.ativos import (
    MAX_PIXELS_DECODIFICACAO,
    SLOTS_DE_ICONE,
    TIPO_PARA_SLOT,
    TipoDeAtivo,
    detectar_mime_marca,
    extensao_para_mime,
    limite_para_tipo,
    sanitizar_nome_arquivo,
    validar_dimensoes,
    validar_tipo_de_ativo,
)


def test_tipos_e_slots_fechados_de_ativos() -> None:
    assert SLOTS_DE_ICONE == (
        "inicio",
        "aprovacoes",
        "financeiro",
        "eventos",
        "comunicacao",
        "relatorios",
    )
    assert len(TipoDeAtivo) == 8
    assert set(TIPO_PARA_SLOT.values()) == set(SLOTS_DE_ICONE)
    assert MAX_PIXELS_DECODIFICACAO == 16_777_216


def test_limites_por_tipo_de_ativo() -> None:
    for tipo in (TipoDeAtivo.ESCUDO, TipoDeAtivo.SIMBOLO_SECUNDARIO):
        limite = limite_para_tipo(tipo)
        assert limite.max_bytes == 2 * 1024 * 1024
        assert limite.max_lado == 2048

    for slot in SLOTS_DE_ICONE:
        tipo = TipoDeAtivo(f"ICONE_{slot.upper()}")
        limite = limite_para_tipo(tipo)
        assert limite.max_bytes == 512 * 1024
        assert limite.max_lado == 512


def test_detectar_mime_marca_aceita_apenas_png_e_webp() -> None:
    png_cabecalho = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"
    webp_cabecalho = b"RIFF\x24\x00\x00\x00WEBPVP8 "

    assert detectar_mime_marca(png_cabecalho) == "image/png"
    assert detectar_mime_marca(webp_cabecalho) == "image/webp"


@pytest.mark.parametrize(
    "conteudo",
    [
        b"",
        b"<svg xmlns='http://www.w3.org/2000/svg'></svg>",
        b"<?xml version='1.0'?><svg></svg>",
        b"<html><script>alert(1)</script></html>",
        b"\xff\xd8\xff\xe0\x00\x10JFIF",
        b"%PDF-1.7\n",
        b"GIF89a",
        b"PK\x03\x04",
        b"RIFF\x00\x00\x00\x00WAVE",
        b"\x89PNG\r\n",
    ],
)
def test_detectar_mime_marca_rejeita_formatos_proibidos(conteudo: bytes) -> None:
    assert detectar_mime_marca(conteudo) is None


def test_validar_tipo_de_ativo_e_extensao() -> None:
    assert validar_tipo_de_ativo("ESCUDO") is TipoDeAtivo.ESCUDO
    assert validar_tipo_de_ativo("ICONE_FINANCEIRO") is TipoDeAtivo.ICONE_FINANCEIRO
    with pytest.raises(ValueError, match="Tipo de ativo"):
        validar_tipo_de_ativo("OUTRO")

    assert extensao_para_mime("image/png") == "png"
    assert extensao_para_mime("image/webp") == "webp"
    with pytest.raises(ValueError, match="MIME"):
        extensao_para_mime("image/svg+xml")


def test_validar_dimensoes_por_categoria() -> None:
    validar_dimensoes(2048, 2048, TipoDeAtivo.ESCUDO)
    validar_dimensoes(512, 512, TipoDeAtivo.ICONE_INICIO)

    with pytest.raises(ValueError, match="dimens"):
        validar_dimensoes(0, 100, TipoDeAtivo.ESCUDO)
    with pytest.raises(ValueError, match="2048"):
        validar_dimensoes(2049, 100, TipoDeAtivo.ESCUDO)
    with pytest.raises(ValueError, match="512"):
        validar_dimensoes(100, 513, TipoDeAtivo.ICONE_EVENTOS)


def test_sanitizar_nome_arquivo() -> None:
    assert sanitizar_nome_arquivo("../../escudo clube (1).png", "png") == "escudo_clube_1_.png"
    assert sanitizar_nome_arquivo("   ", "webp") == "ativo.webp"
