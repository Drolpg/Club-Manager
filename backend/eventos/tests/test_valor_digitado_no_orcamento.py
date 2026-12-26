"""No orçamento do evento e no reenvio do gasto o valor chega como texto: o malformado é recusado no campo."""

from typing import Any

import pytest

from eventos.services import eventos
from eventos.tests.conftest import (
    aprovar,
    conteudo_da_tela,
    decidir,
    itens_do_orcamento,
    proposta,
    recarregado,
)
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

MALFORMADOS = ["1.50.00", "15.00,5", "0.500", "1.5000", "1e3", "1_500"]


def _abrir_orcamento(papeis: dict[str, Usuario], valor: str) -> Any:
    evento = eventos.propor(papeis["proponente"].id, **proposta(envolve_custo=True))
    aprovar(papeis["aprovador"], evento.id_da_solicitacao_do_evento)
    dados = itens_do_orcamento(valor)
    corpo = {**dados, "categoria_id": str(dados["categoria_id"]), "setor_id": str(dados["setor_id"])}
    rota = f"/api/v1/eventos/{recarregado(evento).id}/orcamento/"
    return apoio.cliente_de(papeis["aprovador"]).post(rota, corpo, format="json")


def _campos_recusados(resposta: Any) -> list[str]:
    assert resposta.status_code == 400, resposta.content
    assert resposta.json()["error"]["code"] == "VALIDATION_ERROR"
    return list(resposta.json()["error"]["details"])


@pytest.mark.parametrize("valor", MALFORMADOS)
def test_orcamento_recusa_o_valor_malformado(papeis: dict[str, Usuario], valor: str) -> None:
    assert _campos_recusados(_abrir_orcamento(papeis, valor)) == ["itens"]


def test_a_recusa_do_orcamento_diz_a_posicao_e_o_campo_do_item(papeis: dict[str, Usuario]) -> None:
    detalhes = _abrir_orcamento(papeis, "15.00,5").json()["error"]["details"]

    assert detalhes == {"itens": {"0": {"valor": ["Valor em dinheiro inválido: '15.00,5'."]}}}


@pytest.mark.parametrize("valor", ["150.00", "10.5", "1500"])
def test_orcamento_aceita_o_valor_com_ate_duas_casas(papeis: dict[str, Usuario], valor: str) -> None:
    resposta = _abrir_orcamento(papeis, valor)
    assert resposta.status_code == 201, resposta.content


def test_reenvio_do_gasto_recusa_o_valor_malformado(papeis: dict[str, Usuario]) -> None:
    aberto = _abrir_orcamento(papeis, "150.00")
    solicitacao_id = aberto.json()["orcamento"]["solicitacao_id"]
    assert decidir(papeis["gastos"], solicitacao_id, "contestar").status_code == 200
    dono = apoio.cliente_de(papeis["aprovador"])
    rota = f"/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/reenviar/"

    recusado = dono.post(rota, {"conteudo": conteudo_da_tela("0.500")}, format="json")
    assert _campos_recusados(recusado) == ["itens"]
    aceito = dono.post(rota, {"conteudo": conteudo_da_tela("120.5")}, format="json")
    assert aceito.status_code == 200, aceito.content
