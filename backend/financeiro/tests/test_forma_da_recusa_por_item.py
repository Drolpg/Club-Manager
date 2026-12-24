"""A forma da recusa por item, sem banco: do serializer ou da regra do gasto até o envelope (RNF-11, RF-073).

As mesmas recusas, pelas rotas, estão em `test_recusa_por_item.py`.
"""

import json
import uuid
from typing import Any

import pytest
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.renderers import JSONRenderer

from financeiro.http.serializers import (
    NovaSolicitacaoGastoSerializer,
    PedirComplementoSerializer,
    RenegociarDividaSerializer,
)
from financeiro.services.gastos import preparar_solicitacao_de_gasto
from kernel.errors import BusinessError, exception_handler

ITENS = [
    {"descricao": "Bola", "valor": "10.00"},
    {"descricao": "Rede", "valor": "15.00,5"},
    {"descricao": "Apito", "valor": "20.00"},
]
PARCELAS = [
    {"valor": "10.00", "vencimento": "2030-01-10"},
    {"valor": "15.00,5", "vencimento": "2030-02-10"},
]
NUMERO_INVALIDO = {"1": {"valor": [{"message": "Um número válido é necessário.", "code": "invalid"}]}}


def _detalhes(recusa: Exception) -> Any:
    """O `details` como o cliente o recebe, já em JSON."""
    resposta = exception_handler(recusa, {})
    assert resposta.status_code == 400
    corpo = json.loads(JSONRenderer().render(resposta.data))["error"]
    assert corpo["code"] == "VALIDATION_ERROR"
    return corpo["details"]


@pytest.mark.parametrize(
    ("serializer", "lista", "enviados"),
    [
        (NovaSolicitacaoGastoSerializer, "itens", ITENS),
        (PedirComplementoSerializer, "itens", ITENS),
        (RenegociarDividaSerializer, "parcelas", PARCELAS),
    ],
)
def test_a_recusa_de_formato_vem_em_objeto_por_posicao(
    serializer: type[serializers.Serializer[Any]], lista: str, enviados: list[dict[str, str]]
) -> None:
    with pytest.raises(ValidationError) as recusa:
        serializer(data={lista: enviados}).is_valid(raise_exception=True)

    assert _detalhes(recusa.value)[lista] == NUMERO_INVALIDO


def _recusa_da_regra(itens: list[Any]) -> Any:
    """Sem categoria nem setor, os itens são conferidos sem consulta ao banco."""
    with pytest.raises(BusinessError) as recusa:
        preparar_solicitacao_de_gasto({"descricao": "Material", "itens": itens}, uuid.uuid4())
    return _detalhes(recusa.value)["itens"]


@pytest.mark.parametrize(
    ("descricao", "valor", "campo", "motivo"),
    [
        ("Rede", "15.00,5", "valor", "Valor em dinheiro inválido: '15.00,5'."),
        ("Rede", "0.00", "valor", "Cada item precisa ter valor maior que zero."),
        (" ", "1.00", "descricao", "A descrição do item não pode ficar vazia."),
        ("x" * 161, "1.00", "descricao", "A descrição do item deve ter no máximo 160 caracteres."),
        (None, "1.00", "descricao", "A descrição de cada item precisa ser texto."),
    ],
)
def test_a_recusa_da_regra_do_gasto_vem_na_mesma_forma(
    descricao: str | None, valor: str, campo: str, motivo: str
) -> None:
    recusado = {"descricao": descricao, "valor": valor}

    assert _recusa_da_regra([ITENS[0], recusado]) == {"1": {campo: [motivo]}}


@pytest.mark.parametrize(
    ("itens", "motivo"),
    [
        ([], "Informe ao menos um item de gasto."),
        (["solto"], "Cada item precisa informar descrição e valor."),
    ],
)
def test_a_recusa_da_lista_inteira_continua_em_lista_de_textos(itens: list[Any], motivo: str) -> None:
    assert _recusa_da_regra(itens) == [motivo]
