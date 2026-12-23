"""Editar ou reabrir o pedido devolve o complemento ao andamento, até a nova decisão (RF-079, RF-128)."""

import pytest

from aprovacoes import public as aprovacoes
from financeiro.models import SituacaoComplemento
from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import erro

pytestmark = pytest.mark.django_db


def test_editar_o_aprovado_impede_o_envio_ate_a_nova_decisao_e_vale_o_valor_novo() -> None:
    cenario = Cenario()
    comp = cenario.complemento("30.00", decisao="aprovar")

    edicao = cenario.mandar("editar", comp.solicitacao_id, conteudo=cenario.conteudo("20.00"))
    assert edicao.status_code == 200, edicao.content

    comp.refresh_from_db()
    assert comp.situacao == SituacaoComplemento.EM_ANDAMENTO
    assert (str(comp.valor), comp.aprovado_em, comp.decidido_em) == ("20.00", None, None)
    detalhe = cenario.detalhe()
    assert detalhe["complemento_a_enviar"] is None
    assert detalhe["tem_complemento_em_andamento"] is True
    assert erro(cenario.enviar(comp)) == (422, "NAO_AGUARDA_ENVIO")

    assert cenario.decidir("aprovar", comp.solicitacao_id).status_code == 200
    assert cenario.detalhe()["complemento_a_enviar"] == {"id": str(comp.id), "valor": "20.00"}
    assert erro(cenario.enviar(comp, "30.00")) == (422, "VALOR_ACIMA_DO_APROVADO")
    assert cenario.enviar(comp, "20.00").status_code == 201
    assert cenario.acoes_no_historico() == [
        "COMPLEMENTO_SOLICITADO",
        "COMPLEMENTO_APROVADO",
        "COMPLEMENTO_REABERTO",
        "COMPLEMENTO_APROVADO",
    ]


@pytest.mark.parametrize("com_conteudo", [False, True])
def test_recusado_reaberto_e_aprovado_pode_ser_enviado(com_conteudo: bool) -> None:
    cenario = Cenario()
    comp = cenario.complemento(decisao="recusar")
    corpo = {"conteudo": cenario.conteudo("30.00")} if com_conteudo else {}

    reabertura = cenario.mandar("reabrir", comp.solicitacao_id, justificativa="Faltou a nota", **corpo)
    assert reabertura.status_code == 200, reabertura.content

    comp.refresh_from_db()
    assert comp.situacao == SituacaoComplemento.EM_ANDAMENTO
    assert cenario.decidir("aprovar", comp.solicitacao_id).status_code == 200
    comp.refresh_from_db()
    assert comp.situacao == SituacaoComplemento.APROVADO
    assert cenario.enviar(comp).status_code == 201


def test_reabrir_com_outro_complemento_em_andamento_e_recusado() -> None:
    cenario = Cenario()
    recusado = cenario.complemento(decisao="recusar")
    outro = cenario.complemento()

    reabertura = cenario.mandar(
        "reabrir", recusado.solicitacao_id, justificativa="De novo", conteudo=cenario.conteudo("30.00")
    )

    assert erro(reabertura) == (422, "COMPLEMENTO_JA_EM_ANDAMENTO")
    recusado.refresh_from_db()
    outro.refresh_from_db()
    assert (recusado.situacao, outro.situacao) == ("RECUSADO", "EM_ANDAMENTO")
    assert aprovacoes.situacao_de(recusado.solicitacao_id) == aprovacoes.Situacao.RECUSADA


@pytest.mark.parametrize("estornada", [False, True])
def test_reabrir_depois_da_saida_encerrada_e_recusado(estornada: bool) -> None:
    cenario = Cenario()
    comp = cenario.complemento(decisao="recusar")
    assert cenario.liquidar().status_code == 200
    if estornada:
        assert cenario.estornar().status_code == 201

    reabertura = cenario.mandar(
        "reabrir", comp.solicitacao_id, justificativa="De novo", conteudo=cenario.conteudo("30.00")
    )

    assert erro(reabertura) == (422, "NAO_ESTA_EM_CONFERENCIA")
    assert aprovacoes.situacao_de(comp.solicitacao_id) == aprovacoes.Situacao.RECUSADA
