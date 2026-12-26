"""A recusa de um item enviado numa lista diz a posição e o campo dele (RNF-11, RF-073).

O site e o app mostram a recusa no campo do item por esta forma: mudá-la deixa a pessoa sem saber qual
corrigir.
"""

import uuid
from collections.abc import Callable
from typing import Any

import pytest

from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import BASE_FIN, client, novo_diretor

pytestmark = pytest.mark.django_db

MALFORMADO = "15.00,5"
ITENS = [
    {"descricao": "Bola", "valor": "10.00"},
    {"descricao": "Rede", "valor": MALFORMADO},
    {"descricao": "Apito", "valor": "20.00"},
]
DE_FORMATO = {"1": {"valor": [{"message": "Um número válido é necessário.", "code": "invalid"}]}}
DE_REGRA = {"1": {"valor": ["Valor em dinheiro inválido: '15.00,5'."]}}


def _detalhes(resposta: Any) -> Any:
    assert resposta.status_code == 400, resposta.content
    corpo = resposta.json()["error"]
    assert corpo["code"] == "VALIDATION_ERROR"
    return corpo["details"]


def _pedir_gasto(cenario: Cenario) -> Any:
    corpo = {**cenario.conteudo("1.00"), "itens": ITENS}
    return cenario.c_sol.post(f"{BASE_FIN}gastos/", corpo, format="json")


def _pedir_complemento(cenario: Cenario) -> Any:
    rota = f"{BASE_FIN}saidas/{cenario.saida.id}/complementos/"
    return cenario.c_sol.post(rota, {"itens": ITENS}, format="json")


def _mandar_itens(itens: list[Any], *, decisao: str = "contestar", comando: str = "reenviar") -> Any:
    """Um gasto já decidido volta com outros itens, pelo comando de quem pediu."""
    cenario = Cenario()
    pedido = cenario.c_sol.post(f"{BASE_FIN}gastos/", cenario.conteudo("100.00"), format="json")
    assert pedido.status_code == 201, pedido.content
    solicitacao_id = pedido.json()["id"]
    assert cenario.decidir(decisao, solicitacao_id).status_code == 200
    conteudo = {**cenario.conteudo("1.00"), "itens": itens}
    return cenario.mandar(comando, solicitacao_id, conteudo=conteudo)


@pytest.mark.parametrize("pedir", [_pedir_gasto, _pedir_complemento])
def test_no_pedido_a_recusa_vem_por_posicao(pedir: Callable[[Cenario], Any]) -> None:
    assert _detalhes(pedir(Cenario())) == {"itens": DE_FORMATO}


@pytest.mark.parametrize(("decisao", "comando"), [("contestar", "reenviar"), ("aprovar", "editar")])
def test_ao_reenviar_e_ao_editar_a_recusa_vem_por_posicao(decisao: str, comando: str) -> None:
    resposta = _mandar_itens(ITENS, decisao=decisao, comando=comando)

    assert _detalhes(resposta) == {"itens": DE_REGRA}


@pytest.mark.parametrize(
    ("descricao", "valor", "campo", "motivo"),
    [
        (" ", "1.00", "descricao", "A descrição do item não pode ficar vazia."),
        ("x" * 161, "1.00", "descricao", "A descrição do item deve ter no máximo 160 caracteres."),
        (None, "1.00", "descricao", "A descrição de cada item precisa ser texto."),
        ("Rede", "0.00", "valor", "Cada item precisa ter valor maior que zero."),
    ],
)
def test_cada_regra_do_item_aponta_o_campo_dela(
    descricao: str | None, valor: str, campo: str, motivo: str
) -> None:
    resposta = _mandar_itens([ITENS[0], {"descricao": descricao, "valor": valor}])

    assert _detalhes(resposta) == {"itens": {"1": {campo: [motivo]}}}


@pytest.mark.parametrize(
    ("itens", "motivo"),
    [
        ([], "Informe ao menos um item de gasto."),
        (["solto"], "Cada item precisa informar descrição e valor."),
    ],
)
def test_a_recusa_da_lista_inteira_continua_no_campo_da_lista(itens: list[Any], motivo: str) -> None:
    assert _detalhes(_mandar_itens(itens)) == {"itens": [motivo]}


def test_nas_parcelas_da_renegociacao_a_recusa_vem_por_posicao() -> None:
    """A forma é conferida antes de a cobrança ser procurada: nenhuma precisa existir."""
    parcelas = [
        {"valor": "10.00", "vencimento": "2030-01-10"},
        {"valor": MALFORMADO, "vencimento": "2030-02-10"},
    ]
    resposta = client(novo_diretor("rpi_adm", admin=True)).post(
        f"{BASE_FIN}cobrancas/{uuid.uuid4()}/renegociar/",
        {"motivo_id": str(uuid.uuid4()), "parcelas": parcelas},
        format="json",
    )

    assert _detalhes(resposta) == {"parcelas": DE_FORMATO}
