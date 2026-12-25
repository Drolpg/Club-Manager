"""O formulário do gasto e a lista de saídas não consultam o banco por pessoa nem por saída."""

import uuid
from datetime import timedelta
from decimal import Decimal
from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from rest_framework.test import APIClient

from financeiro.domain.autorizacao import PERM_GASTOS_APROVAR
from financeiro.domain.transicoes import SituacaoEntrada
from financeiro.models import (
    CategoriaFinanceira,
    Complemento,
    Entrada,
    Envio,
    PrestacaoDeContas,
    Saida,
    SituacaoComplemento,
    SituacaoPrestacao,
    TipoEntrada,
)
from financeiro.tests.conftest import BASE_FIN, client, conceder_permissoes, novo_diretor
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

SAIDAS = f"{BASE_FIN}saidas/"
REFERENCIAS = f"{BASE_FIN}referencias-gastos/"


def _ler(cliente: APIClient, rota: str) -> tuple[int, Any]:
    with CaptureQueriesContext(connection) as consultas:
        resposta = cliente.get(rota)
    assert resposta.status_code == 200, resposta.content
    return len(consultas), resposta.json()


def _aprovadores(quantos: int) -> None:
    for _ in range(quantos):
        conceder_permissoes(novo_diretor("muitos"), PERM_GASTOS_APROVAR)


def _comprovante() -> dict[str, Any]:
    return {
        "comprovante_chave": "envios/x.pdf",
        "comprovante_nome": "x.pdf",
        "comprovante_mime": "application/pdf",
        "comprovante_tamanho": 1,
    }


def _saida_completa(solicitante: Usuario) -> Saida:
    """100 aprovados e enviados, dois complementos (um enviado), prestação refeita e três devoluções."""
    agora = timezone.now()
    entrada_cat, _ = CategoriaFinanceira.objects.get_or_create(nome="Volta", natureza="ENTRADA")
    saida_cat, _ = CategoriaFinanceira.objects.get_or_create(nome="Ida", natureza="SAIDA")
    saida = Saida.objects.create(
        solicitacao_id=uuid.uuid4(),
        versao_aprovada=1,
        solicitante_id=solicitante.id,
        categoria=saida_cat,
        categoria_nome="Ida",
        setor_id=uuid.uuid4(),
        setor_nome="Futebol",
        descricao="Viagem",
        valor_aprovado=Decimal("100.00"),
        situacao="EM_CONFERENCIA",
    )
    enviado, _a_enviar, _recusado = (
        Complemento.objects.create(
            saida=saida,
            solicitacao_id=uuid.uuid4(),
            valor=valor,
            situacao=situacao,
            aprovado_em=agora + timedelta(minutes=minutos),
        )
        for valor, situacao, minutos in (
            (Decimal("30.00"), SituacaoComplemento.APROVADO, 0),
            (Decimal("7.00"), SituacaoComplemento.APROVADO, 1),
            (Decimal("900.00"), SituacaoComplemento.RECUSADO, 2),
        )
    )
    for valor, complemento in ((Decimal("100.00"), None), (Decimal("30.00"), enviado)):
        Envio.objects.create(
            saida=saida,
            complemento=complemento,
            valor=valor,
            enviado_por_id=solicitante.id,
            enviado_em=agora,
            **_comprovante(),
        )
    for valor, da_prestacao in (
        (Decimal("55.00"), SituacaoPrestacao.DEVOLVIDA),
        (Decimal("90.00"), SituacaoPrestacao.VIGENTE),
    ):
        PrestacaoDeContas.objects.create(
            saida=saida,
            valor=valor,
            descricao="Hotel",
            registrada_por_id=solicitante.id,
            situacao=da_prestacao,
        )
    for valor, da_entrada in (
        (Decimal("25.00"), SituacaoEntrada.VALIDADA),
        (Decimal("5.00"), SituacaoEntrada.EM_VALIDACAO),
        (Decimal("3.00"), SituacaoEntrada.REJEITADA),
    ):
        Entrada.objects.create(
            tipo=TipoEntrada.DEVOLUCAO,
            saida=saida,
            categoria=entrada_cat,
            categoria_nome="Volta",
            valor=valor,
            data=timezone.localdate(),
            origem="Sobra",
            evidencia_texto="Pix",
            registrada_por_id=solicitante.id,
            situacao=da_entrada.value,
        )
    return saida


def test_as_referencias_do_gasto_nao_consultam_por_pessoa() -> None:
    eu = novo_diretor("eu")
    conceder_permissoes(eu, PERM_GASTOS_APROVAR)
    _aprovadores(2)
    cliente = client(eu)
    com_poucos, _ = _ler(cliente, REFERENCIAS)
    _aprovadores(10)

    com_muitos, dados = _ler(cliente, REFERENCIAS)

    assert len(dados["aprovadores_gastos"]) == 13
    assert len(dados["aprovadores_elegiveis"]) == 12
    assert com_muitos == com_poucos


def test_a_lista_de_saidas_nao_consulta_por_saida_nem_por_solicitante() -> None:
    eu = novo_diretor("eu")
    conceder_permissoes(eu)
    _saida_completa(novo_diretor("sol"))
    cliente = client(eu)
    com_uma, _ = _ler(cliente, SAIDAS)
    for _ in range(6):
        _saida_completa(novo_diretor("sol"))

    com_sete, dados = _ler(cliente, SAIDAS)

    assert len({item["solicitante"]["id"] for item in dados["itens"]}) == 7
    assert com_sete == com_uma


def test_a_lista_e_o_detalhe_somam_o_mesmo_que_antes() -> None:
    eu = novo_diretor("eu")
    conceder_permissoes(eu)
    saida = _saida_completa(novo_diretor("sol"))
    cliente = client(eu)

    _, pagina = _ler(cliente, SAIDAS)
    _, detalhe = _ler(cliente, f"{SAIDAS}{saida.id}/")

    esperado = {
        "valor_aprovado_total": "137.00",
        "total_enviado": "130.00",
        "total_gasto": "90.00",
        "total_devolvido_validado": "25.00",
        "total_devolvido_pendente": "5.00",
        "tem_complemento_aprovado_para_enviar": True,
        "tem_complemento_em_andamento": False,
    }
    for lido in (pagina["itens"][0], detalhe):
        assert {campo: lido[campo] for campo in esperado} == esperado
    assert detalhe["complemento_a_enviar"]["valor"] == "7.00"
