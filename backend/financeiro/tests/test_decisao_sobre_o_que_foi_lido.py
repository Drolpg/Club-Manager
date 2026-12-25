"""Quem decide diz qual pagamento ou prestação conferiu: a troca é recusada."""

import uuid
from typing import Any

import pytest

from financeiro import tipos
from financeiro.models import Cobranca, Pagamento, PrestacaoDeContas, Saida
from financeiro.services import pagamentos, questionamentos, saidas
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.conftest import BASE_FIN, client, erro, garantir_motivo

pytestmark = pytest.mark.django_db


class _PagamentoTrocado:
    """O validador abriu o primeiro comprovante; outro o rejeitou e o devedor mandou o segundo."""

    def __init__(self) -> None:
        self.livro = Livro()
        self.cobranca = self.livro.cobranca()
        self.livro.registrar_pagamento(self.cobranca)
        self.lido = Pagamento.objects.get(cobranca=self.cobranca)
        self.motivo_rejeitar = garantir_motivo(self.livro.c_admin, tipos.DECISAO_PAGAMENTO_REJEITAR)
        pagamentos.rejeitar(
            self.livro.validador.id, self.cobranca.id, motivo_id=uuid.UUID(self.motivo_rejeitar)
        )
        self.livro.registrar_pagamento(self.cobranca)
        self.atual = Pagamento.objects.get(cobranca=self.cobranca, situacao="EM_VALIDACAO")

    def decidir(self, comando: str, motivo_id: Any, **corpo: Any) -> Any:
        return client(self.livro.validador).post(
            f"{BASE_FIN}cobrancas/{self.cobranca.id}/{comando}-pagamento/",
            {"motivo_id": str(motivo_id), **corpo},
            format="json",
        )


@pytest.mark.parametrize("comando", ["validar", "rejeitar"])
def test_decisao_sobre_o_pagamento_anterior_e_recusada(comando: str) -> None:
    caso = _PagamentoTrocado()
    motivo = caso.livro.m_val_p if comando == "validar" else caso.motivo_rejeitar

    resposta = caso.decidir(comando, motivo, pagamento_id=str(caso.lido.id))

    assert erro(resposta) == (409, "PAGAMENTO_DESATUALIZADO")
    caso.atual.refresh_from_db()
    assert caso.atual.situacao == "EM_VALIDACAO"
    assert Cobranca.objects.get(pk=caso.cobranca.id).situacao == "EM_VALIDACAO"


def test_decisao_sobre_o_pagamento_atual_vale() -> None:
    caso = _PagamentoTrocado()

    assert (
        caso.decidir("validar", caso.livro.m_val_p, pagamento_id=str(caso.atual.id)).json()["situacao"]
        == "PAGA"
    )


def test_sem_dizer_o_pagamento_a_decisao_vale_para_o_atual() -> None:
    """O site e o app de hoje ainda não mandam o campo."""
    caso = _PagamentoTrocado()

    assert caso.decidir("validar", caso.livro.m_val_p).status_code == 200


def test_decisao_sobre_o_questionamento_anterior_e_recusada() -> None:
    """Outro decidiu o que a pessoa lia, e o devedor abriu um novo."""
    livro = Livro()
    cobranca = livro.cobranca()
    motivo = garantir_motivo(livro.c_admin, tipos.DECISAO_QUESTIONAMENTO_DECIDIR)
    lido = questionamentos.questionar(ator_id=livro.devedor.id, cobranca_id=cobranca.id, texto="Já paguei.")
    lido_id = lido.questionamentos.get().id
    questionamentos.decidir(
        ator_id=livro.admin.id, cobranca_id=cobranca.id, decisao="MANTER", motivo_id=uuid.UUID(motivo)
    )
    questionamentos.questionar(ator_id=livro.devedor.id, cobranca_id=cobranca.id, texto="O valor mudou.")
    atual_id = cobranca.questionamentos.get(situacao="ABERTO").id

    def decidir(questionamento_id: uuid.UUID) -> Any:
        return livro.c_admin.post(
            f"{BASE_FIN}cobrancas/{cobranca.id}/questionamento/decidir/",
            {"decisao": "CANCELAR", "motivo_id": motivo, "questionamento_id": str(questionamento_id)},
            format="json",
        )

    assert erro(decidir(lido_id)) == (409, "QUESTIONAMENTO_DESATUALIZADO")
    assert decidir(atual_id).json()["situacao"] == "CANCELADA"


class _PrestacaoTrocada:
    """Quem liquida abriu a primeira prestação; ela foi devolvida e refeita."""

    def __init__(self) -> None:
        self.livro = Livro()
        self.saida = self.livro.saida("100.00")
        self.livro.enviar(self.saida, "100.00")
        self.livro.prestar(self.saida, "100.00")
        self.lida = PrestacaoDeContas.objects.get(saida=self.saida)
        self.motivo = garantir_motivo(self.livro.c_admin, tipos.DECISAO_PRESTACAO_DEVOLVER)
        saidas.devolver_prestacao(self.livro.fin.id, self.saida.id, motivo_id=uuid.UUID(self.motivo))
        self.livro.prestar(self.saida, "100.00")
        self.atual = PrestacaoDeContas.objects.get(saida=self.saida, situacao="VIGENTE")

    def decidir(self, comando: str, **corpo: Any) -> Any:
        if comando == "devolver-prestacao":
            corpo["motivo_id"] = self.motivo
        return self.livro.c_fin.post(f"{BASE_FIN}saidas/{self.saida.id}/{comando}/", corpo, format="json")


@pytest.mark.parametrize("comando", ["liquidar", "devolver-prestacao"])
def test_decisao_sobre_a_prestacao_anterior_e_recusada(comando: str) -> None:
    caso = _PrestacaoTrocada()

    resposta = caso.decidir(comando, prestacao_id=str(caso.lida.id))

    assert erro(resposta) == (409, "PRESTACAO_DESATUALIZADA")
    caso.atual.refresh_from_db()
    assert caso.atual.situacao == "VIGENTE"
    assert Saida.objects.get(pk=caso.saida.id).situacao == "EM_CONFERENCIA"


@pytest.mark.parametrize(
    ("comando", "situacao"), [("liquidar", "LIQUIDADA"), ("devolver-prestacao", "RECURSO_ENVIADO")]
)
def test_decisao_sobre_a_prestacao_atual_vale(comando: str, situacao: str) -> None:
    caso = _PrestacaoTrocada()

    assert caso.decidir(comando, prestacao_id=str(caso.atual.id)).json()["situacao"] == situacao


@pytest.mark.parametrize("comando", ["liquidar", "devolver-prestacao"])
def test_sem_dizer_a_prestacao_a_decisao_vale_para_a_atual(comando: str) -> None:
    caso = _PrestacaoTrocada()

    assert caso.decidir(comando).status_code == 200
