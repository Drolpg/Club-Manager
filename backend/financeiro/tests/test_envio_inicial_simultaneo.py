"""O envio inicial que se cruza com quem cancela ou edita o pedido: um vale, e nunca há impasse (RF-075).

Duas transações reais, paradas num ponto escolhido, nas duas ordens. Ordem das travas: pedido, saída.
"""

import uuid
from collections.abc import Callable
from typing import Any

import pytest

from aprovacoes import public as aprovacoes
from auditoria import public as auditoria
from financeiro import handlers
from financeiro.models import Saida
from financeiro.services import orcamentos, saidas
from financeiro.tests.apoio_concorrencia import cruzar
from financeiro.tests.cenario_de_complemento import Cenario, pdf
from kernel.dinheiro import Dinheiro

pytestmark = pytest.mark.django_db(transaction=True)

Mudar = Callable[[Cenario, Saida], Any]


def _aguardando_envio(cenario: Cenario, *, evento_id: uuid.UUID | None = None) -> Saida:
    conteudo = cenario.conteudo("100.00", descricao="Uniformes")
    if evento_id is None:
        pedido = cenario.c_sol.post("/api/v1/financeiro/gastos/", conteudo, format="json")
        assert pedido.status_code == 201, pedido.content
        solicitacao_id = uuid.UUID(pedido.json()["id"])
    else:
        solicitacao_id = orcamentos.abrir(
            solicitante_id=cenario.solicitante.id,
            descricao="Uniformes",
            categoria_id=uuid.UUID(str(cenario.categoria_id)),
            setor_id=uuid.UUID(cenario.setor_id),
            itens=conteudo["itens"],
            evento_id=evento_id,
        )
    assert cenario.decidir("aprovar", solicitacao_id).status_code == 200
    return Saida.objects.get(solicitacao_id=solicitacao_id)


def _enviar(cenario: Cenario, saida: Saida) -> Any:
    return saidas.enviar_recurso(
        cenario.quem_envia.id, saida.id, valor=Dinheiro("100.00"), arquivo=pdf(), complemento_id=None
    )


def _cancelar(cenario: Cenario, saida: Saida) -> None:
    aprovacoes.cancelar(saida.solicitacao_id, ator_id=cenario.solicitante.id, motivo="Desisti")


def _editar(cenario: Cenario, saida: Saida) -> None:
    aprovacoes.nova_versao_pelo_dono(
        saida.solicitacao_id,
        tipo="financeiro.gasto",
        ator_id=cenario.solicitante.id,
        conteudo=cenario.conteudo("80.00"),
        justificativa="Ajuste",
    )


def _cancelar_com_o_evento(cenario: Cenario, saida: Saida) -> None:
    assert saida.evento_id is not None
    orcamentos.cancelar_com_o_evento(
        saida.solicitacao_id,
        evento_id=saida.evento_id,
        titulo_do_evento="Amistoso",
        ator_id=cenario.solicitante.id,
        motivo="Chuva",
    )


def _enviada(saida: Saida) -> bool:
    saida.refresh_from_db()
    em_execucao = aprovacoes.situacao_de(saida.solicitacao_id) == aprovacoes.Situacao.EM_EXECUCAO
    assert (saida.situacao == "RECURSO_ENVIADO") == em_execucao == saida.envios.exists()
    return em_execucao


def _avisou_o_cancelamento_do_evento(saida: Saida) -> bool:
    registros = auditoria.historico_do_item("saida", saida.id)
    return "ORCAMENTO_DE_EVENTO_CANCELADO" in [registro.acao for registro in registros]


@pytest.mark.parametrize(
    ("mudar", "recusa"), [(_cancelar, "NAO_PODE_CANCELAR"), (_editar, "NAO_PODE_EDITAR")]
)
def test_quem_muda_o_pedido_durante_o_envio_e_recusado(mudar: Mudar, recusa: str) -> None:
    cenario = Cenario()
    saida = _aguardando_envio(cenario)

    resultados = cruzar(
        lambda: _enviar(cenario, saida),
        lambda: mudar(cenario, saida),
        modulo=saidas,
        funcao="validar_e_salvar_anexo",
    )

    assert resultados == ("sucesso", recusa)
    assert _enviada(saida)


@pytest.mark.parametrize("mudar", [_cancelar, _editar])
def test_quem_envia_durante_a_mudanca_do_pedido_e_recusado(mudar: Mudar) -> None:
    cenario = Cenario()
    saida = _aguardando_envio(cenario)

    resultados = cruzar(
        lambda: mudar(cenario, saida),
        lambda: _enviar(cenario, saida),
        modulo=handlers,
        funcao="_complemento_do_pedido",
    )

    assert resultados == ("sucesso", "NAO_AGUARDA_ENVIO")
    assert not _enviada(saida)
    assert saida.situacao == "CANCELADA"


def test_o_evento_cancelado_durante_o_envio_deixa_a_saida_seguir_e_avisa() -> None:
    cenario = Cenario()
    saida = _aguardando_envio(cenario, evento_id=uuid.uuid7())

    resultados = cruzar(
        lambda: _enviar(cenario, saida),
        lambda: _cancelar_com_o_evento(cenario, saida),
        modulo=saidas,
        funcao="validar_e_salvar_anexo",
    )

    assert resultados == ("sucesso", "sucesso")
    assert _enviada(saida)
    assert _avisou_o_cancelamento_do_evento(saida)


def test_o_envio_durante_o_cancelamento_do_evento_termina_coerente() -> None:
    """O envio entra depois de o cancelamento ler a situação do pedido, e antes de ele o travar."""
    cenario = Cenario()
    saida = _aguardando_envio(cenario, evento_id=uuid.uuid7())

    resultados = cruzar(
        lambda: _cancelar_com_o_evento(cenario, saida),
        lambda: _enviar(cenario, saida),
        modulo=aprovacoes,
        funcao="obter_solicitacao",
    )

    assert resultados == ("sucesso", "sucesso")
    assert _enviada(saida)
    assert _avisou_o_cancelamento_do_evento(saida)
