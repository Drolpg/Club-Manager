"""Gerador determinístico de recibo de pagamento em PDF 1.4 (CA-19); a ReportLab só mede o texto."""

import unicodedata
import uuid
from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from reportlab.pdfbase.pdfmetrics import stringWidth

_LARGURA_UTIL = 595 - 2 * 56
"""Em pontos: a folha A4 menos a margem de cada lado."""

_Fonte = tuple[str, int]
_FONTE_DO_NOME: _Fonte = ("Helvetica-Bold", 14)
_FONTE_DO_CORPO: _Fonte = ("Helvetica", 11)


@dataclass(frozen=True)
class DadosRecibo:
    """Dados imutáveis exibidos no recibo em PDF de uma cobrança paga."""

    cobranca_id: uuid.UUID
    devedor_nome: str
    categoria_nome: str
    descricao: str
    valor: Decimal
    data_pagamento: date
    data_validacao: date
    nome_do_clube: str = ""


def _reais(valor: Decimal) -> str:
    formatado = f"{valor:,.2f}"
    return "R$ " + formatado.replace(",", "_").replace(".", ",").replace("_", ".")


def _data_br(valor: date) -> str:
    return valor.strftime("%d/%m/%Y")


def _em_winansi(texto: str) -> bytes:
    """Codifica em WinAnsi (cp1252), a das fontes do recibo; o que elas não têm vira "?".

    O texto é composto antes: a letra e o acento digitados em separado viram um caractere só.
    """
    return unicodedata.normalize("NFC", texto).encode("cp1252", errors="replace")


def _escapar_pdf(texto: str) -> bytes:
    """Escapa a barra invertida e os parênteses, que delimitam o texto no PDF."""
    return _em_winansi(texto.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)"))


def _cabe(texto: str, fonte: _Fonte) -> bool:
    return float(stringWidth(texto, *fonte)) <= _LARGURA_UTIL


def _quebrar_linhas(texto: str, fonte: _Fonte = _FONTE_DO_CORPO) -> list[str]:
    """Quebra entre palavras, pela largura; a palavra maior que a linha é cortada, para caber na folha."""
    linhas: list[str] = []
    linha = ""
    # Mede o texto como ele será desenhado, já com os acentos compostos e as trocas por "?".
    for palavra in _em_winansi(texto).decode("cp1252").split():
        junto = f"{linha} {palavra}" if linha else palavra
        if _cabe(junto, fonte):
            linha = junto
            continue
        if linha:
            linhas.append(linha)
        linha = palavra
        while not _cabe(linha, fonte):
            corte = next(n for n in range(len(linha) - 1, 0, -1) if _cabe(linha[:n], fonte))
            linhas.append(linha[:corte])
            linha = linha[corte:]
    return [*linhas, linha] if linha else linhas


def _montar_stream(dados: DadosRecibo) -> bytes:
    comandos: list[bytes] = [b"BT", b"/F2 14 Tf", b"56 790 Td"]
    for trecho in _quebrar_linhas(dados.nome_do_clube, _FONTE_DO_NOME):
        comandos.append(b"(" + _escapar_pdf(trecho) + b") Tj")
        comandos.append(b"0 -18 Td")
    comandos += [
        b"/F2 16 Tf",
        b"0 -12 Td",
        b"(RECIBO DE PAGAMENTO) Tj",
        b"/F1 11 Tf",
        b"0 -28 Td",
        b"(" + _escapar_pdf("Situação: PAGA") + b") Tj",
    ]
    linhas = [
        f"Código da cobrança: {dados.cobranca_id}",
        f"Devedor: {dados.devedor_nome}",
        f"Categoria: {dados.categoria_nome}",
        f"Valor pago: {_reais(dados.valor)}",
        f"Data do pagamento: {_data_br(dados.data_pagamento)}",
        f"Data da validação: {_data_br(dados.data_validacao)}",
    ]
    for idx, linha in enumerate(linhas):
        salto = -24 if idx == 0 else -20
        for trecho in _quebrar_linhas(linha):
            comandos.append(f"0 {salto} Td".encode("ascii"))
            comandos.append(b"(" + _escapar_pdf(trecho) + b") Tj")
            salto = -14

    comandos.append(b"0 -24 Td")
    comandos.append(b"/F2 11 Tf")
    comandos.append(b"(" + _escapar_pdf("Descrição:") + b") Tj")
    comandos.append(b"/F1 11 Tf")
    for trecho in _quebrar_linhas(dados.descricao) or ["-"]:
        comandos.append(b"0 -18 Td")
        comandos.append(b"(" + _escapar_pdf(trecho) + b") Tj")

    comandos.append(b"ET")
    return b"\n".join(comandos) + b"\n"


def gerar_recibo_pdf(dados: DadosRecibo) -> bytes:
    """Gera um PDF 1.4 válido e byte-a-byte determinístico (sem timestamps variáveis)."""
    stream = _montar_stream(dados)
    objetos: list[bytes] = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        (
            b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
            b"/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n"
        ),
        (
            b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica "
            b"/Encoding /WinAnsiEncoding >>\nendobj\n"
        ),
        (
            b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold "
            b"/Encoding /WinAnsiEncoding >>\nendobj\n"
        ),
        (f"6 0 obj\n<< /Length {len(stream)} >>\nstream\n".encode("ascii") + stream + b"endstream\nendobj\n"),
    ]

    partes: list[bytes] = [b"%PDF-1.4\n"]
    offsets: list[int] = [0]
    posicao = len(partes[0])
    for obj in objetos:
        offsets.append(posicao)
        partes.append(obj)
        posicao += len(obj)

    xref_inicio = posicao
    xref_linhas = [f"xref\n0 {len(objetos) + 1}\n".encode("ascii"), b"0000000000 65535 f \n"]
    for off in offsets[1:]:
        xref_linhas.append(f"{off:010d} 00000 n \n".encode("ascii"))
    trailer = (
        f"trailer\n<< /Size {len(objetos) + 1} /Root 1 0 R >>\nstartxref\n{xref_inicio}\n%%EOF\n"
    ).encode("ascii")

    return b"".join(partes + xref_linhas + [trailer])
