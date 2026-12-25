"""Escritor de PDF com a ReportLab (ADR-019): A4, tabelas que continuam nas páginas seguintes com o cabeçalho
repetido, e "página N de M".

Texto vindo de pessoa nunca entra como marcação do `Paragraph`, que interpreta tags (inclusive
`<img src=...>`, que leria um arquivo local, e atributos avaliados): todo texto é escapado antes de virar
parágrafo. O cabeçalho exibe nome, escudo e cor primária vindos de `marca` via `Cabecalho`.
"""

import io
import re
from typing import Any
from xml.sax.saxutils import escape

from PIL import Image, UnidentifiedImageError
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from relatorios.domain.csv_seguro import formatar_para_leitura
from relatorios.domain.documento import Cabecalho, Documento, Tabela, TipoDeColuna, Valor

_MARGEM = 15 * mm
_TOPO = 34 * mm
_LADO_ESCUDO = 14 * mm
_DESLOCAMENTO_ESCUDO = 18 * mm
_MAX_PIXELS_ESCUDO = 16_777_216
_COR_PADRAO = "#1D4ED8"
_HEX_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")
_FONTE = "Helvetica"
_NEGRITO = "Helvetica-Bold"
_ESTILOS = getSampleStyleSheet()
_CELULA = ParagraphStyle("celula", parent=_ESTILOS["BodyText"], fontName=_FONTE, fontSize=8, leading=10)
_TITULO_DA_TABELA = ParagraphStyle("titulo_da_tabela", parent=_ESTILOS["Heading3"], fontName=_NEGRITO)
_RESUMO = ParagraphStyle("resumo", parent=_ESTILOS["BodyText"], fontName=_FONTE, fontSize=9, leading=12)


def _texto(valor: str, estilo: ParagraphStyle) -> Paragraph:
    """Um parágrafo com o texto escapado: nenhuma tag de quem escreveu é interpretada."""
    return Paragraph(escape(valor), estilo)


def _cor_valida(cor: str | None) -> str | None:
    if cor is None:
        return None
    limpa = cor.strip()
    if _HEX_RE.fullmatch(limpa):
        return limpa.upper()
    return _COR_PADRAO


def _preparar_escudo(escudo_bytes: bytes | None) -> tuple[Any, float, float] | None:
    if not escudo_bytes:
        return None
    Image.MAX_IMAGE_PIXELS = _MAX_PIXELS_ESCUDO
    try:
        with Image.open(io.BytesIO(escudo_bytes)) as img:
            largura_px, altura_px = img.size
            if largura_px < 1 or altura_px < 1:
                return None
            convertida = img.convert("RGBA")
            buf = io.BytesIO()
            convertida.save(buf, format="PNG")
            buf.seek(0)
    except Image.DecompressionBombError, UnidentifiedImageError, OSError, ValueError:
        return None

    escala = min(_LADO_ESCUDO / largura_px, _LADO_ESCUDO / altura_px)
    return ImageReader(buf), largura_px * escala, altura_px * escala


class _CanvasNumerado(canvas.Canvas):  # type: ignore[misc]
    """Guarda as páginas e, no fim, escreve "página N de M" em cada uma."""

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._paginas: list[dict[str, Any]] = []

    def showPage(self) -> None:
        self._paginas.append(dict(self.__dict__))
        self._startPage()

    def save(self) -> None:
        total = len(self._paginas)
        for estado in self._paginas:
            self.__dict__.update(estado)
            self.setFont(_FONTE, 8)
            self.drawRightString(
                self._pagesize[0] - _MARGEM, 10 * mm, f"página {self._pageNumber} de {total}"
            )
            super().showPage()
        super().save()


def _desenhar_cabecalho(documento: Documento, cabecalho: Cabecalho) -> Any:
    gerado = f"Gerado em {cabecalho.gerado_em.strftime('%d/%m/%Y %H:%M')} por {cabecalho.gerado_por}"
    escudo_info = _preparar_escudo(cabecalho.escudo)
    cor_hex = _cor_valida(cabecalho.cor)

    def desenhar(tela: Any, _doc: Any) -> None:
        tela.saveState()
        largura_pagina, altura_pagina = tela._pagesize
        topo = altura_pagina - _MARGEM

        if cor_hex is not None:
            cor_marca = colors.HexColor(cor_hex)
            tela.setFillColor(cor_marca)
            tela.rect(
                _MARGEM,
                altura_pagina - 8 * mm,
                largura_pagina - 2 * _MARGEM,
                1.5 * mm,
                stroke=0,
                fill=1,
            )
            tela.setStrokeColor(cor_marca)
            tela.setLineWidth(0.75)
            tela.line(_MARGEM, topo - 17 * mm, largura_pagina - _MARGEM, topo - 17 * mm)
            tela.setFillColor(colors.black)

        x_texto = _MARGEM
        if escudo_info is not None:
            reader, w, h = escudo_info
            y_escudo = topo - 13 * mm + (_LADO_ESCUDO - h) / 2.0
            tela.drawImage(reader, _MARGEM, y_escudo, width=w, height=h, mask="auto")
            x_texto = _MARGEM + _DESLOCAMENTO_ESCUDO

        tela.setFont(_NEGRITO, 9)
        tela.drawString(x_texto, topo, cabecalho.nome)
        tela.setFont(_NEGRITO, 13)
        tela.drawString(x_texto, topo - 6 * mm, documento.titulo)
        tela.setFont(_FONTE, 8)
        tela.drawString(x_texto, topo - 11 * mm, documento.parametros)
        tela.drawString(x_texto, topo - 15 * mm, gerado)
        tela.restoreState()

    return desenhar


_RECUO = 10  # o recuo da célula, 3 pontos de cada lado, e uma folga para o parágrafo não quebrar a palavra
_TEXTO_MINIMO = 60
_NUMERICAS = frozenset({TipoDeColuna.DINHEIRO, TipoDeColuna.INTEIRO})


def _medida(texto: str) -> float:
    return float(stringWidth(texto, _FONTE, _CELULA.fontSize)) + _RECUO


def _fixas(tabela: Tabela) -> dict[int, float]:
    """A largura das colunas que não são texto: a do maior valor, para nenhum valor quebrar em duas linhas."""
    return {
        i: max(
            [_medida(formatar_para_leitura(linha[i], coluna.tipo)) for linha in tabela.linhas]
            + [_medida(palavra) for palavra in coluna.nome.split()]
        )
        for i, coluna in enumerate(tabela.colunas)
        if coluna.tipo != TipoDeColuna.TEXTO
    }


def _pesos(tabela: Tabela, disponivel: float) -> list[float]:
    pesos = [3 if coluna.tipo == TipoDeColuna.TEXTO else 1.2 for coluna in tabela.colunas]
    return [disponivel * peso / sum(pesos) for peso in pesos]


def _cabe(tabela: Tabela, disponivel: float) -> bool:
    textos = sum(1 for coluna in tabela.colunas if coluna.tipo == TipoDeColuna.TEXTO)
    return sum(_fixas(tabela).values()) + textos * _TEXTO_MINIMO <= disponivel


def _larguras(tabela: Tabela, disponivel: float) -> list[float]:
    """Pelos pesos; a coluna que não é texto e não cabe ganha a largura medida, tirada das de texto."""
    larguras = _pesos(tabela, disponivel)
    fixas = {i: largura for i, largura in _fixas(tabela).items() if largura > larguras[i]}
    if not fixas:
        return larguras
    textos = [i for i, coluna in enumerate(tabela.colunas) if coluna.tipo == TipoDeColuna.TEXTO]
    sobra = disponivel - sum(fixas.get(i, larguras[i]) for i in range(len(larguras)) if i not in textos)
    peso_dos_textos = sum(larguras[i] for i in textos) or 1.0
    return [
        fixas.get(
            i, max(sobra * larguras[i] / peso_dos_textos, _TEXTO_MINIMO) if i in textos else larguras[i]
        )
        for i in range(len(larguras))
    ]


def _celula(valor: Valor, tipo: TipoDeColuna) -> Any:
    """Texto de pessoa vira parágrafo escapado, que quebra linha; o resto vai como `str`, sem marcação."""
    texto = formatar_para_leitura(valor, tipo)
    return _texto(texto, _CELULA) if tipo == TipoDeColuna.TEXTO else texto


def _tabela(tabela: Tabela, disponivel: float, cor_hex: str | None) -> Table:
    cabecalho = [_texto(coluna.nome, _CELULA) for coluna in tabela.colunas]
    linhas = [
        [_celula(valor, coluna.tipo) for valor, coluna in zip(linha, tabela.colunas, strict=True)]
        for linha in tabela.linhas
    ]
    # `splitInRow`: a linha com texto mais alto que a página continua na seguinte, em vez de dar erro.
    resultado = Table(
        [cabecalho, *linhas], colWidths=_larguras(tabela, disponivel), repeatRows=1, splitInRow=1
    )

    if cor_hex is not None:
        cor_marca = colors.HexColor(cor_hex)
        fundo_cabecalho: Any = colors.Color(
            1.0 - 0.12 * (1.0 - cor_marca.red),
            1.0 - 0.12 * (1.0 - cor_marca.green),
            1.0 - 0.12 * (1.0 - cor_marca.blue),
        )
        cor_linha: Any = cor_marca
    else:
        fundo_cabecalho = colors.lightgrey
        cor_linha = colors.grey

    estilo = [
        ("BACKGROUND", (0, 0), (-1, 0), fundo_cabecalho),
        ("LINEBELOW", (0, 0), (-1, 0), 0.75 if cor_hex is not None else 0.5, cor_linha),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("FONT", (0, 1), (-1, -1), _FONTE, _CELULA.fontSize, _CELULA.leading),
    ]
    estilo += [
        ("ALIGN", (i, 1), (i, -1), "RIGHT")
        for i, coluna in enumerate(tabela.colunas)
        if coluna.tipo in _NUMERICAS
    ]
    resultado.setStyle(TableStyle(estilo))
    return resultado


def _pagina(documento: Documento) -> tuple[float, float]:
    """A4 em pé; deitado quando alguma tabela não cabe em pé."""
    em_pe = A4[0] - 2 * _MARGEM
    deitado: tuple[float, float] = landscape(A4)
    return A4 if all(_cabe(tabela, em_pe) for tabela in documento.tabelas) else deitado


def escrever_pdf(documento: Documento, cabecalho: Cabecalho, *, compactar: bool = True) -> bytes:
    """O PDF do documento. `invariant` deixa o arquivo igual para o mesmo conteúdo (sem data de criação)."""
    saida = io.BytesIO()
    pagina = _pagina(documento)
    pdf = SimpleDocTemplate(
        saida,
        pagesize=pagina,
        leftMargin=_MARGEM,
        rightMargin=_MARGEM,
        topMargin=_TOPO,
        bottomMargin=_MARGEM + 5 * mm,
        title=documento.titulo,
        author=cabecalho.nome,
        invariant=1,
        pageCompression=1 if compactar else 0,
    )
    disponivel = pagina[0] - 2 * _MARGEM
    cor_hex = _cor_valida(cabecalho.cor)
    historia: list[Any] = [
        _texto(f"{item.rotulo}: {formatar_para_leitura(item.valor, item.tipo)}", _RESUMO)
        for item in documento.resumo
    ]
    for tabela in documento.tabelas:
        historia += [
            Spacer(1, 4 * mm),
            _texto(tabela.titulo, _TITULO_DA_TABELA),
            _tabela(tabela, disponivel, cor_hex),
        ]
    desenhar = _desenhar_cabecalho(documento, cabecalho)
    pdf.build(historia, onFirstPage=desenhar, onLaterPages=desenhar, canvasmaker=_CanvasNumerado)
    return saida.getvalue()
