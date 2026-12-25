"""Quem foi avisado para enviar o recurso é avisado também quando não é mais para enviar (RF-042, RF-074)."""

from typing import Any

import pytest

from financeiro import tipos
from financeiro.models import Saida
from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import BASE_FIN, notificacoes_do

pytestmark = pytest.mark.django_db


def _avisos(cliente: Any) -> list[str]:
    return [n["texto"] for n in notificacoes_do(cliente) if n["tipo"] == tipos.NOTIF_ENVIO_SUSPENSO]


def _gasto_aprovado(cenario: Cenario) -> str:
    pedido = cenario.c_sol.post(
        f"{BASE_FIN}gastos/", cenario.conteudo("70.00", descricao="Bolas novas"), format="json"
    )
    solicitacao_id = str(pedido.json()["id"])
    assert cenario.decidir("aprovar", solicitacao_id).status_code == 200
    return solicitacao_id


def test_editar_o_gasto_aprovado_avisa_quem_envia() -> None:
    cenario = Cenario()
    solicitacao_id = _gasto_aprovado(cenario)

    resposta = cenario.mandar(
        "editar", solicitacao_id, conteudo=cenario.conteudo("90.00", descricao="Bolas novas")
    )

    assert resposta.status_code == 200, resposta.content
    assert Saida.objects.get(solicitacao_id=solicitacao_id).situacao == "CANCELADA"
    [texto] = _avisos(cenario.c_env)
    assert "“Bolas novas” (R$ 70,00) voltou para análise" in texto
    assert _avisos(cenario.c_sol) == []


def test_cancelar_o_gasto_aprovado_avisa_quem_envia() -> None:
    cenario = Cenario()
    solicitacao_id = _gasto_aprovado(cenario)

    assert cenario.mandar("cancelar", solicitacao_id, motivo="Não precisa mais").status_code == 200

    [texto] = _avisos(cenario.c_env)
    assert "“Bolas novas” (R$ 70,00) foi cancelado" in texto


def test_gasto_que_nao_chegou_a_ser_aprovado_nao_avisa() -> None:
    cenario = Cenario()
    pedido = cenario.c_sol.post(f"{BASE_FIN}gastos/", cenario.conteudo("70.00"), format="json")

    assert cenario.mandar("cancelar", pedido.json()["id"], motivo="Engano").status_code == 200

    assert _avisos(cenario.c_env) == []


@pytest.mark.parametrize(
    ("comando", "corpo", "trecho"),
    [("cancelar", {"motivo": "Não precisa"}, "foi cancelado"), ("editar", {}, "voltou para análise")],
)
def test_complemento_aprovado_que_muda_avisa_quem_envia(
    comando: str, corpo: dict[str, Any], trecho: str
) -> None:
    cenario = Cenario()
    comp = cenario.complemento("30.00", decisao="aprovar")
    if comando == "editar":
        corpo = {"conteudo": cenario.conteudo("20.00")}

    assert cenario.mandar(comando, comp.solicitacao_id, **corpo).status_code == 200

    [texto] = _avisos(cenario.c_env)
    assert "R$ 30,00" in texto
    assert trecho in texto


def test_complemento_ainda_em_analise_nao_avisa() -> None:
    cenario = Cenario()
    comp = cenario.complemento("30.00")

    assert cenario.mandar("cancelar", comp.solicitacao_id, motivo="Engano").status_code == 200

    assert _avisos(cenario.c_env) == []
