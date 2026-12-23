"""Estornar a devolução e liquidar a saída ao mesmo tempo, em duas transações reais (ADR-013, RF-083).

Seja qual for a ordem, a saída nunca termina liquidada com a devolução estornada, e as duas não se travam.
"""

import uuid
from typing import Any

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from financeiro import tipos
from financeiro.domain.autorizacao import (
    PERM_ENTRADAS_VALIDAR,
    PERM_FINANCEIRO_ESTORNAR,
    PERM_GASTOS_APROVAR,
    PERM_SAIDAS_ENVIAR,
    PERM_SAIDAS_LIQUIDAR,
)
from financeiro.models import Entrada, Estorno, Saida
from financeiro.services import avisos, entradas, estornos, gastos, saidas
from financeiro.tests.apoio_concorrencia import admin_e_cliente, ao_mesmo_tempo, cruzar, garantir_setor
from financeiro.tests.conftest import (
    client,
    conceder_permissoes,
    garantir_categoria,
    garantir_motivo,
    novo_diretor,
)
from kernel.dinheiro import Dinheiro
from tests.apoio import versao_atual_de

pytestmark = pytest.mark.django_db(transaction=True)

_PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


class _Cenario:
    """Uma saída em conferência, com a sobra devolvida e validada: pronta para liquidar."""

    def __init__(self) -> None:
        _, c_admin = admin_e_cliente()
        self.financeiro = novo_diretor("fin")
        conceder_permissoes(self.financeiro, PERM_GASTOS_APROVAR, PERM_SAIDAS_ENVIAR, PERM_SAIDAS_LIQUIDAR)
        validador = novo_diretor("val")
        conceder_permissoes(validador, PERM_ENTRADAS_VALIDAR)
        self.estornador = novo_diretor("est")
        conceder_permissoes(self.estornador, PERM_FINANCEIRO_ESTORNAR)
        solicitante = novo_diretor("sol")
        conceder_permissoes(solicitante)
        self.motivo = uuid.UUID(garantir_motivo(c_admin, tipos.DECISAO_ESTORNAR))

        solicitacao = gastos.abrir_solicitacao(
            solicitante.id,
            descricao="Arbitragem",
            categoria_id=uuid.UUID(garantir_categoria(c_admin, natureza="SAIDA")),
            setor_id=garantir_setor(c_admin),
            itens=[{"descricao": "Arbitragem", "valor": "200.00"}],
        )
        resposta = client(self.financeiro).post(
            f"/api/v1/aprovacoes/solicitacoes/{solicitacao.id}/aprovar/",
            {
                "versao": versao_atual_de(solicitacao.id),
                "motivo_id": garantir_motivo(c_admin, "solicitacao.aprovar"),
                "texto": "Ok",
            },
            format="json",
        )
        assert resposta.status_code == 200, resposta.content
        self.saida_id = Saida.objects.get(solicitacao_id=solicitacao.id).id
        saidas.enviar_recurso(
            self.financeiro.id,
            self.saida_id,
            valor=Dinheiro("200.00"),
            arquivo=SimpleUploadedFile("envio.pdf", _PDF, content_type="application/pdf"),
        )
        saidas.prestar_contas(
            solicitante.id, self.saida_id, valor=Dinheiro("150.00"), descricao="Recibo do árbitro"
        )
        devolucao: dict[str, Any] = saidas.devolver_sobra(
            solicitante.id,
            self.saida_id,
            valor=Dinheiro("50.00"),
            categoria_id=uuid.UUID(garantir_categoria(c_admin)),
            evidencia_texto="Pix da sobra",
        )
        self.devolucao_id = uuid.UUID(str(devolucao["id"]))
        entradas.validar(
            validador.id,
            self.devolucao_id,
            motivo_id=uuid.UUID(garantir_motivo(c_admin, tipos.DECISAO_ENTRADA_VALIDAR)),
        )

    def liquidar(self) -> None:
        saidas.liquidar(self.financeiro.id, self.saida_id)

    def estornar(self) -> None:
        estornos.estornar_entrada(
            self.estornador.id, self.devolucao_id, motivo_id=self.motivo, justificativa="Pix não caiu"
        )

    def situacoes(self) -> tuple[str, str]:
        return (
            Saida.objects.get(pk=self.saida_id).situacao,
            Entrada.objects.get(pk=self.devolucao_id).situacao,
        )


def test_estornar_durante_a_liquidacao_espera_e_e_recusado() -> None:
    cen = _Cenario()

    resultados = cruzar(cen.liquidar, cen.estornar, modulo=avisos, funcao="saida_liquidada")

    assert cen.situacoes() == ("LIQUIDADA", "VALIDADA")
    assert resultados == ("sucesso", "NAO_PODE_ESTORNAR")
    assert not Estorno.objects.exists()


def test_liquidar_durante_o_estorno_espera_e_e_recusado() -> None:
    cen = _Cenario()

    resultados = cruzar(cen.estornar, cen.liquidar, modulo=avisos, funcao="registro_estornado")

    assert cen.situacoes() == ("EM_CONFERENCIA", "ESTORNADA")
    assert resultados == ("sucesso", "DIFERENCA_NAO_ACERTADA")


def test_estornar_e_liquidar_juntos_so_deixam_um_passar() -> None:
    cen = _Cenario()

    resultados = ao_mesmo_tempo(cen.liquidar, cen.estornar)

    assert (cen.situacoes(), resultados) in [
        (("LIQUIDADA", "VALIDADA"), ("sucesso", "NAO_PODE_ESTORNAR")),
        (("EM_CONFERENCIA", "ESTORNADA"), ("DIFERENCA_NAO_ACERTADA", "sucesso")),
    ]
