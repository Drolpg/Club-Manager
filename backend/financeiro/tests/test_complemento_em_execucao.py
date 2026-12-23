"""O envio põe o pedido do complemento em execução, e a liquidação o encerra (RF-128, RF-081)."""

from typing import Any

import pytest
from django.utils import timezone

from aprovacoes import public as aprovacoes
from financeiro.models import Complemento, Envio
from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import erro

pytestmark = pytest.mark.django_db


def _editar_e_cancelar(cenario: Cenario, comp: Complemento) -> tuple[Any, Any]:
    return (
        cenario.mandar("editar", comp.solicitacao_id, conteudo=cenario.conteudo("20.00")),
        cenario.mandar("cancelar", comp.solicitacao_id, motivo="Desisti"),
    )


def _gravar_envio(cenario: Cenario, comp: Complemento) -> None:
    """O envio direto no banco, sem mexer no pedido: é assim que ficou o dado antigo."""
    Envio.objects.create(
        saida=cenario.saida,
        complemento=comp,
        valor=comp.valor,
        enviado_por_id=cenario.quem_envia.id,
        enviado_em=timezone.now(),
        comprovante_chave="envios/antigo.pdf",
        comprovante_nome="antigo.pdf",
        comprovante_mime="application/pdf",
        comprovante_tamanho=1,
    )


def test_enviado_o_pedido_entra_em_execucao_e_nao_se_edita_nem_cancela() -> None:
    cenario = Cenario()
    comp = cenario.complemento(decisao="aprovar")
    assert cenario.enviar(comp).status_code == 201

    assert aprovacoes.situacao_de(comp.solicitacao_id) == aprovacoes.Situacao.EM_EXECUCAO
    edicao, cancelamento = _editar_e_cancelar(cenario, comp)
    assert erro(edicao) == (422, "NAO_PODE_EDITAR")
    assert erro(cancelamento) == (422, "NAO_PODE_CANCELAR")
    comp.refresh_from_db()
    assert comp.situacao == "APROVADO"
    assert erro(cenario.enviar(comp)) == (422, "NAO_AGUARDA_ENVIO")


@pytest.mark.parametrize(("valor", "comprovante"), [("30.00", False), ("900.00", True)])
def test_envio_recusado_deixa_o_pedido_aprovado(valor: str, comprovante: bool) -> None:
    cenario = Cenario()
    comp = cenario.complemento(decisao="aprovar")

    assert cenario.enviar(comp, valor, comprovante=comprovante).status_code in (400, 422)

    assert aprovacoes.situacao_de(comp.solicitacao_id) == aprovacoes.Situacao.APROVADA
    assert cenario.enviar(comp).status_code == 201


def test_liquidar_encerra_os_pedidos_enviados_e_o_estorno_nao_os_muda() -> None:
    cenario = Cenario()
    recusado = cenario.complemento(decisao="recusar")
    enviado = cenario.complemento("60.00", decisao="aprovar")
    assert cenario.enviar(enviado, "60.00").status_code == 201

    assert cenario.liquidar("").status_code == 200

    def situacoes() -> list[str]:
        ids = (cenario.saida.solicitacao_id, enviado.solicitacao_id, recusado.solicitacao_id)
        return [aprovacoes.situacao_de(sol_id).value for sol_id in ids]

    assert situacoes() == ["ENCERRADA", "ENCERRADA", "RECUSADA"]
    assert cenario.estornar().status_code == 201
    assert situacoes() == ["ENCERRADA", "ENCERRADA", "RECUSADA"]


def test_enviado_com_o_pedido_ainda_aprovado_nao_muda_e_e_encerrado_na_liquidacao() -> None:
    """Dado gravado antes de o envio pôr o pedido em execução: o envio existe, e o pedido está aprovado."""
    cenario = Cenario()
    comp = cenario.complemento("60.00", decisao="aprovar")
    _gravar_envio(cenario, comp)

    edicao, cancelamento = _editar_e_cancelar(cenario, comp)

    assert erro(edicao) == (422, "NAO_PODE_EDITAR")
    assert erro(cancelamento) == (422, "NAO_PODE_CANCELAR")
    comp.refresh_from_db()
    assert comp.situacao == "APROVADO"
    assert aprovacoes.situacao_de(comp.solicitacao_id) == aprovacoes.Situacao.APROVADA
    assert cenario.liquidar("").status_code == 200
    assert aprovacoes.situacao_de(comp.solicitacao_id) == aprovacoes.Situacao.ENCERRADA


@pytest.mark.parametrize("situacao", ["CANCELADA", "RECUSADA"])
def test_enviado_com_o_pedido_cancelado_ou_recusado_nao_prende_a_liquidacao(situacao: str) -> None:
    """Dado antigo: o envio foi aceito, e só depois o pedido foi cancelado, ou editado e recusado."""
    cenario = Cenario()
    comp = cenario.complemento("60.00", decisao="recusar" if situacao == "RECUSADA" else None)
    if situacao == "CANCELADA":
        assert cenario.mandar("cancelar", comp.solicitacao_id, motivo="Desisti").status_code == 200
    Complemento.objects.filter(pk=comp.pk).update(situacao="APROVADO", aprovado_em=timezone.now())
    _gravar_envio(cenario, comp)

    assert cenario.liquidar("").status_code == 200

    assert aprovacoes.situacao_de(cenario.saida.solicitacao_id) == aprovacoes.Situacao.ENCERRADA
    assert aprovacoes.situacao_de(comp.solicitacao_id) == situacao
