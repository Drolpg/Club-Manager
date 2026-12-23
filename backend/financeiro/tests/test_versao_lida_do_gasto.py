"""Quem aprova um gasto ou um complemento aprova o valor que leu (RF-036, RF-079).

Reenviado depois, a decisão é recusada e nenhuma saída é aberta.
"""

import uuid
from typing import Any

import pytest

from aprovacoes import public as aprovacoes
from financeiro.models import Complemento, Saida
from financeiro.services import gastos, saidas
from financeiro.tests.conftest import client
from financeiro.tests.test_parte8_saidas_servicos import _abrir_e_aprovar, _pdf, _png, _setup_gastos
from kernel.dinheiro import Dinheiro

pytestmark = pytest.mark.django_db


def _comando(cliente: Any, solicitacao_id: uuid.UUID, comando: str, corpo: dict[str, Any]) -> Any:
    return cliente.post(f"/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/{comando}/", corpo, format="json")


def _retirar_e_reenviar(ctx: dict[str, Any], solicitacao_id: uuid.UUID, valor: str) -> None:
    solicitante = client(ctx["solicitante"])
    conteudo = {
        "descricao": "Compra de bolas",
        "categoria_id": str(ctx["cat_saida"].id),
        "setor_id": str(ctx["setor"].id),
        "itens": [{"descricao": "Bolas", "valor": valor}],
        "cotacao_id": None,
    }
    assert _comando(solicitante, solicitacao_id, "retirar", {}).status_code == 200
    reenviada = _comando(solicitante, solicitacao_id, "reenviar", {"conteudo": conteudo})
    assert reenviada.status_code == 200, reenviada.content


def _aprovar(ctx: dict[str, Any], solicitacao_id: uuid.UUID, versao: int) -> Any:
    corpo = {"motivo_id": ctx["m_apr"], "texto": "", "versao": versao}
    return _comando(ctx["c_aprov"], solicitacao_id, "aprovar", corpo)


def test_o_gasto_reenviado_com_outro_valor_nao_abre_saida_pela_versao_antiga() -> None:
    ctx = _setup_gastos()
    solicitacao = gastos.abrir_solicitacao(
        ctx["solicitante"].id,
        descricao="Compra de bolas",
        categoria_id=ctx["cat_saida"].id,
        setor_id=ctx["setor"].id,
        itens=[{"descricao": "Bolas", "valor": "100.00"}],
    )
    _retirar_e_reenviar(ctx, solicitacao.id, "10000.00")

    recusada = _aprovar(ctx, solicitacao.id, 1)

    assert (recusada.status_code, recusada.json()["error"]["code"]) == (409, "VERSAO_DESATUALIZADA")
    assert not Saida.objects.filter(solicitacao_id=solicitacao.id).exists()
    assert _aprovar(ctx, solicitacao.id, 2).status_code == 200
    assert Saida.objects.get(solicitacao_id=solicitacao.id).valor_aprovado == Dinheiro("10000.00").quantia


def test_o_complemento_reenviado_nao_e_aprovado_pela_versao_antiga() -> None:
    ctx = _setup_gastos()
    _, saida = _abrir_e_aprovar(ctx)
    saidas.enviar_recurso(ctx["enviador"].id, saida.id, valor=Dinheiro("300.00"), arquivo=_pdf("v.pdf"))
    saidas.prestar_contas(
        ctx["solicitante"].id, saida.id, valor=Dinheiro("380.00"), descricao="Preço subiu", arquivo=_png()
    )
    pedido = saidas.pedir_complemento(
        ctx["solicitante"].id, saida.id, itens=[{"descricao": "Diferença", "valor": "80.00"}]
    )
    complemento = Complemento.objects.get(pk=pedido["id"])
    _retirar_e_reenviar(ctx, complemento.solicitacao_id, "79.00")

    recusada = _aprovar(ctx, complemento.solicitacao_id, 1)

    assert (recusada.status_code, recusada.json()["error"]["code"]) == (409, "VERSAO_DESATUALIZADA")
    assert aprovacoes.situacao_de(complemento.solicitacao_id) == aprovacoes.Situacao.EM_ANALISE
    complemento.refresh_from_db()
    assert complemento.situacao == "EM_ANDAMENTO"
