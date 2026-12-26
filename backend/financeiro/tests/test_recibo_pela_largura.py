"""O recibo quebra pela largura medida do texto, e não pelo número de letras (RF-059)."""

import re
import uuid
from datetime import date
from decimal import Decimal

import pytest
from reportlab.pdfbase.pdfmetrics import stringWidth

from financeiro.recibo_pdf import DadosRecibo, gerar_recibo_pdf

LARGURA_UTIL = 595 - 2 * 56
FONTES = {b"F1": "Helvetica", b"F2": "Helvetica-Bold"}


def _recibo(texto: str) -> list[tuple[str, float]]:
    """Cada texto desenhado, com a largura que ele tem na fonte e no corpo em vigor."""
    pdf = gerar_recibo_pdf(
        DadosRecibo(
            cobranca_id=uuid.UUID("01932e50-1234-7000-8000-000000000099"),
            devedor_nome=texto,
            categoria_nome=texto,
            descricao=texto,
            valor=Decimal("150.00"),
            data_pagamento=date(2026, 11, 10),
            data_validacao=date(2026, 11, 11),
            nome_do_clube=texto,
        )
    )
    achados: list[tuple[str, float]] = []
    fonte, corpo = "", 0
    for comando in pdf.split(b"\n"):
        if troca := re.fullmatch(rb"/(F\d) (\d+) Tf", comando):
            fonte, corpo = FONTES[troca[1]], int(troca[2])
        elif literal := re.fullmatch(rb"\((.*)\) Tj", comando):
            desenhado = re.sub(rb"\\(.)", rb"\1", literal[1]).decode("cp1252")
            achados.append((desenhado, float(stringWidth(desenhado, fonte, corpo))))
    return achados


@pytest.mark.parametrize(
    ("texto", "desenhada"),
    [
        ("W" * 60, "W"),
        ("M" * 60, "M"),
        ("@" * 200, "@"),
        ("WM " * 20, "W"),
        ("(" * 200, "("),
        # O que a fonte do recibo não tem sai como "?", e é essa a largura que conta.
        ("\U0001f3c6" * 200, "?"),
    ],
)
def test_letras_largas_nao_saem_da_folha_nem_se_perdem(texto: str, desenhada: str) -> None:
    linhas = _recibo(texto)

    assert max(largura for _, largura in linhas) <= LARGURA_UTIL
    # O texto aparece quatro vezes: clube, devedor, categoria e descrição. O resto são os rótulos do recibo.
    nos_rotulos = sum(linha.count(desenhada) for linha, _ in _recibo("i"))
    no_recibo = sum(linha.count(desenhada) for linha, _ in linhas)
    assert no_recibo - nos_rotulos == 4 * texto.count(texto[0])


def test_letras_estreitas_aproveitam_a_folha() -> None:
    assert "i" * 150 in [linha for linha, _ in _recibo("i" * 150)]


def test_palavras_continuam_inteiras_e_na_ordem() -> None:
    texto = "MENSALIDADE DE MARÇO DA CATEGORIA SUB-20 MASCULINO E FEMININO COM DESCONTO PARA IRMÃOS " * 2

    linhas = [linha for linha, _ in _recibo(texto.strip())]

    assert " ".join(linhas[linhas.index("Descrição:") + 1 :]) == texto.strip()
