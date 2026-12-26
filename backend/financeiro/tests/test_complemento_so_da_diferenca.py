"""O complemento é só da diferença entre o gasto e o enviado, em toda versão do pedido (RF-079)."""

import pytest

from aprovacoes import public as aprovacoes
from financeiro.models import Complemento
from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import erro

pytestmark = pytest.mark.django_db

_ACIMA = (422, "COMPLEMENTO_ACIMA_DA_DIFERENCA")


def test_pedido_acima_da_diferenca_e_recusado_sem_deixar_solicitacao() -> None:
    cenario = Cenario()

    recusa = cenario.pedir("60.01")

    assert erro(recusa) == _ACIMA
    assert "R$ 60,00" in recusa.json()["error"]["message"]
    assert not Complemento.objects.filter(saida=cenario.saida).exists()
    assert cenario.pedir("60.00").status_code == 201


def test_editar_ou_reabrir_acima_da_diferenca_e_recusado() -> None:
    cenario = Cenario()
    comp = cenario.complemento(decisao="recusar")
    acima = cenario.conteudo("60.01")

    reabertura = cenario.mandar("reabrir", comp.solicitacao_id, justificativa="Subiu", conteudo=acima)
    assert erro(reabertura) == _ACIMA
    assert aprovacoes.situacao_de(comp.solicitacao_id) == aprovacoes.Situacao.RECUSADA

    aprovado = cenario.complemento(decisao="aprovar")
    assert erro(cenario.mandar("editar", aprovado.solicitacao_id, conteudo=acima)) == _ACIMA
    assert cenario.detalhe()["complemento_a_enviar"] == {"id": str(aprovado.id), "valor": "30.00"}


def test_reenviado_acima_da_diferenca_nao_e_aprovado() -> None:
    """O motor não avisa o módulo dono do reenvio: a conferência acontece na aprovação."""
    cenario = Cenario()
    comp = cenario.complemento()
    assert cenario.decidir("contestar", comp.solicitacao_id).status_code == 200
    reenvio = cenario.mandar("reenviar", comp.solicitacao_id, conteudo=cenario.conteudo("60.01"))
    assert reenvio.status_code == 200, reenvio.content

    assert erro(cenario.decidir("aprovar", comp.solicitacao_id)) == _ACIMA

    assert aprovacoes.situacao_de(comp.solicitacao_id) == aprovacoes.Situacao.EM_ANALISE
    comp.refresh_from_db()
    assert comp.situacao == "EM_ANDAMENTO"
    assert cenario.decidir("recusar", comp.solicitacao_id).status_code == 200


def test_o_valor_digitado_no_envio_tambem_nao_passa_da_diferenca() -> None:
    """A sobra do envio inicial cabe no aprovado, mas não autoriza mandar mais do que a pessoa gastou."""
    cenario = Cenario(enviado="90.00", gasto="120.00")
    comp = cenario.complemento("30.00", decisao="aprovar")

    recusa = cenario.enviar(comp, "40.00")

    assert erro(recusa) == _ACIMA
    assert "Edite ou cancele" not in recusa.json()["error"]["message"]
    assert cenario.enviar(comp, "30.00").status_code == 201


@pytest.mark.parametrize("saida_do_impasse", ["editar", "cancelar"])
def test_aprovado_acima_da_diferenca_atual_nao_e_enviado_ate_editar_ou_cancelar(
    saida_do_impasse: str,
) -> None:
    """A prestação corrigida para menos encolhe a diferença depois de o complemento ter sido aprovado."""
    cenario = Cenario()
    comp = cenario.complemento("60.00", decisao="aprovar")
    cenario.corrigir_prestacao("130.00")

    recusa = cenario.enviar(comp, "30.00")

    assert erro(recusa) == _ACIMA
    mensagem = recusa.json()["error"]["message"]
    assert "R$ 30,00" in mensagem
    assert "Edite ou cancele o pedido" in mensagem
    assert aprovacoes.situacao_de(comp.solicitacao_id) == aprovacoes.Situacao.APROVADA
    if saida_do_impasse == "cancelar":
        assert cenario.mandar("cancelar", comp.solicitacao_id, motivo="Gastou menos").status_code == 200
    else:
        edicao = cenario.mandar("editar", comp.solicitacao_id, conteudo=cenario.conteudo("30.00"))
        assert edicao.status_code == 200, edicao.content
        assert cenario.decidir("aprovar", comp.solicitacao_id).status_code == 200
        assert cenario.enviar(comp, "30.00").status_code == 201
    assert cenario.liquidar().status_code == 200
