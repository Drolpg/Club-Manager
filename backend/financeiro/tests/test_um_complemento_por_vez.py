"""Um complemento de cada vez: o seguinte espera o anterior ser enviado, recusado ou cancelado (RF-079)."""

import pytest

from aprovacoes import public as aprovacoes
from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import BASE_FIN, erro

pytestmark = pytest.mark.django_db


def _pode_pedir(cenario: Cenario) -> bool:
    acoes = cenario.c_sol.get(f"{BASE_FIN}saidas/{cenario.saida.id}/").json()["acoes"]
    return "pedir_complemento" in acoes


@pytest.mark.parametrize("decisao", [None, "aprovar"])
def test_com_um_sem_envio_outro_pedido_e_recusado_e_a_acao_some(decisao: str | None) -> None:
    cenario = Cenario()
    assert _pode_pedir(cenario)
    comp = cenario.complemento(decisao=decisao)

    assert not _pode_pedir(cenario)
    assert erro(cenario.pedir()) == (422, "COMPLEMENTO_JA_EM_ANDAMENTO")

    assert cenario.mandar("cancelar", comp.solicitacao_id, motivo="Desisti").status_code == 200
    assert _pode_pedir(cenario)
    assert cenario.pedir().status_code == 201


def test_depois_do_envio_outro_e_aceito_enquanto_houver_diferenca() -> None:
    cenario = Cenario()
    assert cenario.enviar(cenario.complemento("30.00", decisao="aprovar")).status_code == 201

    assert _pode_pedir(cenario)
    assert cenario.enviar(cenario.complemento("30.00", decisao="aprovar")).status_code == 201

    assert not _pode_pedir(cenario)
    assert erro(cenario.pedir()) == (422, "NAO_HA_EXCESSO_PARA_COMPLEMENTO")


def test_reabrir_um_recusado_com_outro_aprovado_sem_envio_e_recusado() -> None:
    cenario = Cenario()
    recusado = cenario.complemento(decisao="recusar")
    cenario.complemento(decisao="aprovar")

    reabertura = cenario.mandar(
        "reabrir", recusado.solicitacao_id, justificativa="De novo", conteudo=cenario.conteudo("30.00")
    )

    assert erro(reabertura) == (422, "COMPLEMENTO_JA_EM_ANDAMENTO")
    assert aprovacoes.situacao_de(recusado.solicitacao_id) == aprovacoes.Situacao.RECUSADA
