"""O gasto que não aconteceu: presta-se zero, devolve-se tudo e a saída fecha (RF-076, RF-078, RF-081)."""

from decimal import Decimal
from typing import Any

import pytest
from django.db import IntegrityError, transaction

from financeiro.models import PrestacaoDeContas
from financeiro.services import totais
from financeiro.tests.apoio_lancamentos import Livro, _pdf
from financeiro.tests.conftest import BASE_FIN, client, erro

pytestmark = pytest.mark.django_db


def _enviada(livro: Livro) -> Any:
    saida = livro.saida("250.00")
    livro.enviar(saida, "250.00")
    return saida


def _prestar(livro: Livro, saida: Any, **corpo: Any) -> Any:
    return client(livro.solicitante).post(
        f"{BASE_FIN}saidas/{saida.id}/prestacoes/", corpo, format="multipart"
    )


def test_gasto_que_nao_aconteceu_e_devolvido_inteiro_e_liquidado() -> None:
    livro = Livro()
    saida = _enviada(livro)

    resposta = _prestar(livro, saida, valor="0.00", descricao="O jogo foi cancelado.")

    assert resposta.status_code == 201, resposta.content
    assert resposta.json()["total_gasto"] == "0.00"
    livro.devolver(saida, "250.00")
    livro.liquidar(saida)
    assert saida.situacao == "LIQUIDADA"
    assert saida.valor_nao_reembolsado == Decimal("0.00")
    assert totais.realizado_por_saida([saida.id])[saida.id] == Decimal("0.00")


def test_gasto_zero_liquidado_nao_oferece_o_estorno_e_a_api_segue_recusando() -> None:
    livro = Livro()
    saida = _enviada(livro)
    _prestar(livro, saida, valor="0.00", descricao="O jogo foi cancelado.")
    livro.devolver(saida, "250.00")
    livro.liquidar(saida)
    com_gasto = livro.saida_liquidada("300.00", gasto="0.01", devolvido="299.99")
    estornador = client(livro.estornador)

    assert estornador.get(f"{BASE_FIN}saidas/{saida.id}/").json()["acoes"] == []
    assert estornador.get(f"{BASE_FIN}saidas/{com_gasto.id}/").json()["acoes"] == ["estornar"]
    resposta = estornador.post(
        f"{BASE_FIN}saidas/{saida.id}/estornar/",
        {"motivo_id": str(livro.m_est), "justificativa": "Lançado em dobro"},
        format="json",
    )
    assert erro(resposta) == (422, "NAO_PODE_ESTORNAR")


def test_gasto_zero_sem_devolver_tudo_nao_liquida() -> None:
    livro = Livro()
    saida = _enviada(livro)
    _prestar(livro, saida, valor="0.00", descricao="O jogo foi cancelado.")
    livro.devolver(saida, "200.00")

    resposta = livro.c_fin.post(f"{BASE_FIN}saidas/{saida.id}/liquidar/", {}, format="json")

    assert erro(resposta) == (422, "DIFERENCA_NAO_ACERTADA")


def test_gasto_zero_pede_o_motivo_em_texto_mesmo_com_anexo() -> None:
    livro = Livro()
    saida = _enviada(livro)

    resposta = _prestar(livro, saida, valor="0.00", comprovante=_pdf())

    assert erro(resposta) == (400, "VALIDATION_ERROR")
    assert "descricao" in resposta.json()["error"]["details"]


def test_gasto_negativo_continua_recusado() -> None:
    livro = Livro()
    saida = _enviada(livro)

    assert erro(_prestar(livro, saida, valor="-1.00", descricao="x")) == (422, "VALOR_INVALIDO")
    with pytest.raises(IntegrityError), transaction.atomic():
        PrestacaoDeContas.objects.create(
            saida=saida, valor=Decimal("-1.00"), descricao="x", registrada_por_id=livro.solicitante.id
        )
