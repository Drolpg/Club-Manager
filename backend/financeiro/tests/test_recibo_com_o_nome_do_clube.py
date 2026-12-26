"""O recibo sai com acentos e com o nome do clube, e não com o do sistema (RF-059)."""

import re
import uuid
from datetime import date
from decimal import Decimal

import pytest
from reportlab.pdfbase.pdfmetrics import stringWidth

from financeiro.recibo_pdf import DadosRecibo, gerar_recibo_pdf
from financeiro.services import pagamentos
from financeiro.tests.apoio_lancamentos import Livro


def _textos(pdf: bytes) -> list[str]:
    """Os textos desenhados, na ordem, lidos como o leitor de PDF lê (WinAnsi)."""
    literais = re.findall(rb"\((.*)\) Tj", pdf)
    return [re.sub(rb"\\(.)", rb"\1", literal).decode("cp1252") for literal in literais]


def _recibo(nome_do_clube: str) -> list[str]:
    dados = DadosRecibo(
        cobranca_id=uuid.UUID("01932e50-1234-7000-8000-000000000099"),
        devedor_nome="João Antônio",
        categoria_nome="Mensalidade",
        descricao="Mensalidade de março",
        valor=Decimal("150.00"),
        data_pagamento=date(2026, 11, 10),
        data_validacao=date(2026, 11, 11),
        nome_do_clube=nome_do_clube,
    )
    return _textos(gerar_recibo_pdf(dados))


def test_o_recibo_sai_com_acentos_e_com_o_nome_do_clube() -> None:
    assert _recibo("Associação União (Sub-20)") == [
        "Associação União (Sub-20)",
        "RECIBO DE PAGAMENTO",
        "Situação: PAGA",
        "Código da cobrança: 01932e50-1234-7000-8000-000000000099",
        "Devedor: João Antônio",
        "Categoria: Mensalidade",
        "Valor pago: R$ 150,00",
        "Data do pagamento: 10/11/2026",
        "Data da validação: 11/11/2026",
        "Descrição:",
        "Mensalidade de março",
    ]


def test_o_nome_comprido_quebra_em_linhas_sem_perder_nada() -> None:
    nome = "Associação Desportiva e Recreativa dos Amigos do Futebol de Várzea da Zona Leste"
    assert len(nome) == 80

    linhas = _recibo(nome)
    do_nome = linhas[: linhas.index("RECIBO DE PAGAMENTO")]

    assert " ".join(do_nome) == nome
    assert max(stringWidth(linha, "Helvetica-Bold", 14) for linha in do_nome) <= 595 - 2 * 56

    sem_espaco = _recibo("A" * 80)
    assert sem_espaco[:3] == ["A" * 47, "A" * 33, "RECIBO DE PAGAMENTO"]


def test_o_acento_digitado_em_separado_e_o_travessao_aparecem() -> None:
    """O celular pode mandar a letra e o acento como dois caracteres."""
    assert _recibo("Unia\u0303o \u2013 Ve\u0301teranos")[0] == "União – Véteranos"


@pytest.mark.django_db
def test_o_recibo_baixado_usa_o_nome_configurado_na_marca() -> None:
    livro = Livro()
    cobranca = livro.cobranca_paga()
    marca = {
        "nome_do_clube": "Grêmio da Várzea",
        "cor_primaria": "#112233",
        "cor_secundaria": "#445566",
        "cor_acento": "#778899",
        "tema_padrao": "claro",
    }

    sem_marca = _textos(pagamentos.emitir_recibo(livro.devedor.id, cobranca.id).content)
    resposta = livro.c_admin.put("/api/v1/marca/", marca, format="json")
    assert resposta.status_code == 200, resposta.content
    recibo = pagamentos.emitir_recibo(livro.devedor.id, cobranca.id).content

    assert sem_marca[:2] == ["Club Manager", "RECIBO DE PAGAMENTO"]
    assert _textos(recibo)[:2] == ["Grêmio da Várzea", "RECIBO DE PAGAMENTO"]
    assert b"CLUB MANAGER" not in recibo
    assert pagamentos.emitir_recibo(livro.devedor.id, cobranca.id).content == recibo
