"""A cobrança que termina leva junto o questionamento aberto (RF-057, RF-061, RF-063, RF-068, RF-069).

Isentar, perdoar, renegociar e validar o pagamento fecham o questionamento no mesmo comando, como o
cancelamento já fazia, e a auditoria da cobrança registra a decisão.
"""

import uuid
from collections.abc import Callable
from datetime import timedelta

import pytest
from django.utils import timezone

from auditoria import public as auditoria
from financeiro import tipos
from financeiro.models import Cobranca, Questionamento
from financeiro.services import cobrancas, inadimplencia, pagamentos, questionamentos, rotina_diaria
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.conftest import garantir_motivo

pytestmark = pytest.mark.django_db

TEXTO = "Decidido em reunião"


def _questionar(livro: Livro, cobranca: Cobranca) -> Questionamento:
    questionamentos.questionar(ator_id=livro.devedor.id, cobranca_id=cobranca.id, texto="Já paguei")
    return Questionamento.objects.get(cobranca=cobranca)


def _aberta(livro: Livro) -> Cobranca:
    return livro.cobranca("300.00")


def _atrasada(livro: Livro) -> Cobranca:
    cobranca = livro.cobranca("300.00")
    rotina_diaria.executar(cobranca.vencimento + timedelta(days=1))
    cobranca.refresh_from_db()
    assert cobranca.situacao == "ATRASADA"
    return cobranca


def _isentar(livro: Livro, cobranca: Cobranca) -> None:
    cobrancas.isentar(ator_id=livro.admin.id, cobranca_id=cobranca.id, justificativa=TEXTO)


def _motivo_da_divida(livro: Livro) -> uuid.UUID:
    return uuid.UUID(garantir_motivo(livro.c_admin, tipos.DECISAO_DIVIDA_DECIDIR, "Acordo da diretoria"))


def _perdoar(livro: Livro, cobranca: Cobranca) -> None:
    inadimplencia.perdoar(
        ator_id=livro.admin.id, cobranca_id=cobranca.id, motivo_id=_motivo_da_divida(livro), texto=TEXTO
    )


def _renegociar(livro: Livro, cobranca: Cobranca) -> None:
    vencimento = timezone.localdate() + timedelta(days=30)
    inadimplencia.renegociar(
        ator_id=livro.admin.id,
        cobranca_id=cobranca.id,
        motivo_id=_motivo_da_divida(livro),
        texto=TEXTO,
        parcelas=[{"valor": "150.00", "vencimento": vencimento}] * 2,
    )


def _pagar_e_validar(livro: Livro, cobranca: Cobranca) -> None:
    livro.registrar_pagamento(cobranca)
    pagamentos.validar(livro.admin.id, cobranca.id, motivo_id=livro.m_val_p, texto=TEXTO)


Passo = Callable[[Livro, Cobranca], None]
Preparo = Callable[[Livro], Cobranca]


@pytest.mark.parametrize(
    ("preparar", "encerrar", "acao", "decisao"),
    [
        pytest.param(_aberta, _isentar, "COBRANCA_ISENTA", "ISENTAR", id="isentar"),
        pytest.param(_atrasada, _perdoar, "COBRANCA_PERDOADA", "MANTER", id="perdoar"),
        pytest.param(_atrasada, _renegociar, "COBRANCA_RENEGOCIADA", "MANTER", id="renegociar"),
        pytest.param(_aberta, _pagar_e_validar, "COBRANCA_PAGAMENTO_VALIDADO", "MANTER", id="validar"),
    ],
)
def test_encerrar_a_cobranca_fecha_o_questionamento_e_audita(
    preparar: Preparo, encerrar: Passo, acao: str, decisao: str
) -> None:
    livro = Livro()
    cobranca = preparar(livro)
    questionamento = _questionar(livro, cobranca)

    encerrar(livro, cobranca)

    questionamento.refresh_from_db()
    assert (questionamento.situacao, questionamento.decisao) == ("DECIDIDO", decisao)
    assert questionamento.decidido_por_id == livro.admin.id
    assert questionamento.decidido_em is not None
    assert questionamento.decisao_texto == TEXTO
    # A isenção tem justificativa, e não motivo da lista.
    tem_motivo = encerrar is not _isentar
    assert (questionamento.motivo_id is not None) is tem_motivo
    assert (questionamento.motivo_texto != "") is tem_motivo
    assert Cobranca.objects.get(pk=cobranca.pk).tem_questionamento_aberto is False

    encerramento, fechamento = auditoria.historico_do_item("cobranca", cobranca.id)[-2:]
    assert (encerramento.acao, fechamento.acao) == (acao, "COBRANCA_QUESTIONAMENTO_DECIDIDO")
    assert (fechamento.ator_id, fechamento.justificativa) == (livro.admin.id, TEXTO)
    assert fechamento.dados == {
        "questionamento_id": str(questionamento.id),
        "decisao": decisao,
        "motivo_id": str(questionamento.motivo_id) if tem_motivo else None,
        "motivo_texto": questionamento.motivo_texto,
    }


@pytest.mark.parametrize(
    ("preparar", "encerrar"),
    [
        pytest.param(_aberta, _isentar, id="isentar"),
        pytest.param(_atrasada, _perdoar, id="perdoar"),
        pytest.param(_atrasada, _renegociar, id="renegociar"),
        pytest.param(_aberta, _pagar_e_validar, id="validar"),
    ],
)
def test_sem_questionamento_aberto_nao_ha_registro_de_decisao(preparar: Preparo, encerrar: Passo) -> None:
    livro = Livro()
    cobranca = preparar(livro)

    encerrar(livro, cobranca)

    acoes = [r.acao for r in auditoria.historico_do_item("cobranca", cobranca.id)]
    assert "COBRANCA_QUESTIONAMENTO_DECIDIDO" not in acoes


def test_o_questionamento_ja_decidido_nao_muda() -> None:
    livro = Livro()
    cobranca = _aberta(livro)
    questionamento = _questionar(livro, cobranca)
    motivo = uuid.UUID(garantir_motivo(livro.c_admin, tipos.DECISAO_QUESTIONAMENTO_DECIDIR))
    questionamentos.decidir(
        ator_id=livro.admin.id, cobranca_id=cobranca.id, decisao="MANTER", motivo_id=motivo, texto="Vale"
    )

    _isentar(livro, cobranca)

    questionamento.refresh_from_db()
    assert (questionamento.decisao, questionamento.decisao_texto) == ("MANTER", "Vale")
    acoes = [r.acao for r in auditoria.historico_do_item("cobranca", cobranca.id)]
    assert acoes.count("COBRANCA_QUESTIONAMENTO_DECIDIDO") == 1


def test_rejeitar_o_pagamento_deixa_o_questionamento_aberto() -> None:
    livro = Livro()
    cobranca = _aberta(livro)
    questionamento = _questionar(livro, cobranca)
    livro.registrar_pagamento(cobranca)
    motivo = uuid.UUID(garantir_motivo(livro.c_admin, tipos.DECISAO_PAGAMENTO_REJEITAR))

    pagamentos.rejeitar(livro.admin.id, cobranca.id, motivo_id=motivo)

    questionamento.refresh_from_db()
    assert questionamento.situacao == "ABERTO"
