"""Validar a devolução e liquidar a saída ao mesmo tempo, em duas transações reais (RF-078, RF-081).

A liquidação lê o total devolvido e, noutra consulta, se falta validar alguma devolução. Se a validação
entrasse entre as duas, a saída com a prestação corrigida para o valor cheio seria liquidada sem ver que 20
voltaram.
"""

import uuid
from typing import Any
from unittest import mock

import pytest

from financeiro import tipos
from financeiro.domain.autorizacao import PERM_ENTRADAS_VALIDAR
from financeiro.domain.saidas import LiquidacaoResultado
from financeiro.models import Entrada, Saida
from financeiro.services import avisos, entradas, saidas
from financeiro.tests.apoio_concorrencia import cruzar
from financeiro.tests.cenario_de_complemento import Cenario
from financeiro.tests.conftest import (
    client,
    conceder_permissoes,
    garantir_categoria,
    garantir_motivo,
    novo_diretor,
)
from kernel.dinheiro import Dinheiro

pytestmark = pytest.mark.django_db(transaction=True)


class _Sobra(Cenario):
    """Enviado 100, gasto 80 e a sobra de 20 devolvida, à espera de validação."""

    def __init__(self) -> None:
        super().__init__(enviado="100.00", gasto="80.00")
        # O cenário já criou o admin padrão, e o e-mail dele não se repete.
        admin = novo_diretor("sob_adm")
        admin.admin = True
        admin.save(update_fields=["admin"])
        c_admin = client(admin)
        self.validador = novo_diretor("val")
        conceder_permissoes(self.validador, PERM_ENTRADAS_VALIDAR)
        self.motivo_da_validacao = uuid.UUID(garantir_motivo(c_admin, tipos.DECISAO_ENTRADA_VALIDAR))
        dados = saidas.devolver_sobra(
            self.solicitante.id,
            self.saida.id,
            valor=Dinheiro("20.00"),
            categoria_id=uuid.UUID(garantir_categoria(c_admin)),
            evidencia_texto="Pix da sobra",
        )
        self.devolucao_id = uuid.UUID(str(dados["id"]))

    def validar(self) -> None:
        entradas.validar(self.validador.id, self.devolucao_id, motivo_id=self.motivo_da_validacao)

    def liquidar_a_saida(self) -> None:
        saidas.liquidar(self.quem_liquida.id, self.saida.id, justificativa="Sem reembolso")

    def situacoes(self) -> tuple[str, str]:
        return (
            Saida.objects.get(pk=self.saida.id).situacao,
            Entrada.objects.get(pk=self.devolucao_id).situacao,
        )


class _Leitura:
    """O total devolvido, só quando é a liquidação que o lê: a permissão, antes, também o consulta."""

    total = staticmethod(Saida.total_devolvido_validado)


def _liquidar_lendo(saida: Saida, **dados: Any) -> LiquidacaoResultado:
    with mock.patch.object(Saida, "total_devolvido_validado", lambda lida: _Leitura.total(lida)):
        return _LIQUIDAR(saida, **dados)


_LIQUIDAR = Saida.liquidar


def test_validar_no_meio_da_liquidacao_espera_e_a_liquidacao_e_recusada() -> None:
    cen = _Sobra()
    cen.corrigir_prestacao("100.00")

    with mock.patch.object(Saida, "liquidar", _liquidar_lendo):
        liquidacao, validacao = cruzar(cen.liquidar_a_saida, cen.validar, modulo=_Leitura, funcao="total")

    assert (liquidacao, validacao) == ("DEVOLUCAO_PENDENTE", "sucesso")
    assert cen.situacoes() == ("EM_CONFERENCIA", "VALIDADA")


def test_liquidar_durante_a_validacao_espera_e_conta_a_devolucao() -> None:
    cen = _Sobra()

    resultados = cruzar(cen.validar, cen.liquidar_a_saida, modulo=avisos, funcao="entrada_decidida")

    assert resultados == ("sucesso", "sucesso")
    assert cen.situacoes() == ("LIQUIDADA", "VALIDADA")
    assert Saida.objects.get(pk=cen.saida.id).valor_nao_reembolsado == 0
