"""Cada aprovação de um complemento avisa quem envia, com o valor daquela versão (RF-079)."""

import pytest

from financeiro import tipos
from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import notificacoes_do

pytestmark = pytest.mark.django_db


def test_editado_e_aprovado_de_novo_avisa_quem_envia_com_o_valor_novo() -> None:
    cenario = Cenario()
    comp = cenario.complemento("30.00", decisao="aprovar")
    edicao = cenario.mandar("editar", comp.solicitacao_id, conteudo=cenario.conteudo("20.00"))
    assert edicao.status_code == 200, edicao.content
    assert cenario.decidir("aprovar", comp.solicitacao_id).status_code == 200

    textos = [
        aviso["texto"]
        for aviso in notificacoes_do(cenario.c_env)
        if aviso["tipo"] == tipos.NOTIF_COMPLEMENTO_APROVADO
    ]
    assert len(textos) == 2
    assert sum("30,00" in texto for texto in textos) == 1
    assert sum("20,00" in texto for texto in textos) == 1
