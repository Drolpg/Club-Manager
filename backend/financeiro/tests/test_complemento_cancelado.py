"""Cancelar o pedido de um complemento ainda não enviado cancela o complemento (RF-079, RF-128)."""

import pytest

from financeiro.models import SituacaoComplemento
from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import erro

pytestmark = pytest.mark.django_db


def test_cancelar_o_pedido_aprovado_impede_o_envio_e_libera_a_liquidacao() -> None:
    cenario = Cenario()
    comp = cenario.complemento(decisao="aprovar")
    assert cenario.detalhe()["complemento_a_enviar"]["id"] == str(comp.id)

    assert cenario.mandar("cancelar", comp.solicitacao_id, motivo="Desisti").status_code == 200

    comp.refresh_from_db()
    assert comp.situacao == SituacaoComplemento.CANCELADO
    detalhe = cenario.detalhe()
    assert detalhe["complemento_a_enviar"] is None
    assert detalhe["valor_aprovado_total"] == "100.00"
    assert "enviar_recurso" not in detalhe["acoes"]
    assert erro(cenario.enviar(comp)) == (422, "NAO_AGUARDA_ENVIO")
    assert cenario.acoes_no_historico()[-1] == "COMPLEMENTO_CANCELADO"
    assert cenario.liquidar().status_code == 200


def test_cancelar_o_pedido_recusado_nao_muda_o_complemento_nem_o_historico_da_saida() -> None:
    cenario = Cenario()
    comp = cenario.complemento(decisao="recusar")
    antes = cenario.acoes_no_historico()

    assert cenario.mandar("cancelar", comp.solicitacao_id, motivo="Encerrar").status_code == 200

    comp.refresh_from_db()
    assert comp.situacao == SituacaoComplemento.RECUSADO
    assert cenario.acoes_no_historico() == antes


@pytest.mark.parametrize("como", ["contestar", "retirar"])
def test_contestado_ou_retirado_segue_em_andamento_ate_o_reenvio_ser_aprovado(como: str) -> None:
    cenario = Cenario()
    comp = cenario.complemento()
    sol_id = comp.solicitacao_id
    resposta = cenario.decidir(como, sol_id) if como == "contestar" else cenario.mandar(como, sol_id)
    assert resposta.status_code == 200, resposta.content

    comp.refresh_from_db()
    assert comp.situacao == SituacaoComplemento.EM_ANDAMENTO
    assert erro(cenario.liquidar()) == (422, "DIFERENCA_NAO_ACERTADA")
    assert erro(cenario.enviar(comp)) == (422, "NAO_AGUARDA_ENVIO")

    reenvio = cenario.mandar("reenviar", sol_id, conteudo=cenario.conteudo("40.00"))
    assert reenvio.status_code == 200, reenvio.content
    assert cenario.decidir("aprovar", sol_id).status_code == 200
    assert cenario.detalhe()["complemento_a_enviar"] == {"id": str(comp.id), "valor": "40.00"}
