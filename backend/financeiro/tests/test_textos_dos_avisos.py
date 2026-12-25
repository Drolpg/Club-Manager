"""O aviso fala português e leva ao item certo (RF-062, RF-072, RF-083): sem código da API e sem valor cru."""

import uuid
from collections.abc import Callable, Iterator
from datetime import timedelta
from typing import Any
from unittest import mock

import pytest
from django.core import mail
from django.utils import timezone

from financeiro import tipos
from financeiro.models import Cobranca, Entrada
from financeiro.services import inadimplencia, questionamentos, rotina_diaria
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.conftest import client, garantir_motivo, notificacoes_do

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _email_na_hora() -> Iterator[None]:
    """O e-mail é agendado para depois do commit, que não acontece dentro do teste."""
    with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
        yield


CODIGOS = ("MANTER", "ISENTAR", "CANCELAR", "PERDOAR", "RENEGOCIAR")


def _aviso(usuario: Any, tipo: str) -> dict[str, Any]:
    [aviso] = [n for n in notificacoes_do(client(usuario)) if n["tipo"] == tipo]
    return aviso


def _sem_codigo(aviso: dict[str, Any]) -> None:
    """Nem na caixa nem no e-mail, que leva o mesmo texto."""
    [email] = [m for m in mail.outbox if m.subject == aviso["titulo"]]
    assert aviso["texto"] in email.body
    for codigo in CODIGOS:
        assert codigo not in f"{aviso['texto']} {email.body}"


@pytest.mark.parametrize(
    ("decisao", "resultado"),
    [("MANTER", "mantida"), ("ISENTAR", "isenta"), ("CANCELAR", "cancelada")],
)
def test_a_decisao_do_questionamento_vai_em_portugues(decisao: str, resultado: str) -> None:
    livro = Livro()
    motivo = garantir_motivo(livro.c_admin, tipos.DECISAO_QUESTIONAMENTO_DECIDIR, "Conferido no caixa")
    cobranca = livro.cobranca()
    questionamentos.questionar(ator_id=livro.devedor.id, cobranca_id=cobranca.id, texto="Já paguei")
    mail.outbox.clear()

    resposta = livro.c_admin.post(
        f"/api/v1/financeiro/cobrancas/{cobranca.id}/questionamento/decidir/",
        {"decisao": decisao, "motivo_id": motivo, "texto": ""},
        format="json",
    )

    assert resposta.status_code == 200, resposta.content
    aviso = _aviso(livro.devedor, tipos.NOTIF_QUESTIONAMENTO_DECIDIDO)
    assert aviso["texto"] == (
        "Seu questionamento sobre “Mensalidade” foi decidido: "
        f"a cobrança foi {resultado} (Conferido no caixa)."
    )
    _sem_codigo(aviso)


def _perdoar(livro: Livro, cobranca: Cobranca, motivo: uuid.UUID) -> None:
    inadimplencia.perdoar(ator_id=livro.admin.id, cobranca_id=cobranca.id, motivo_id=motivo)


def _renegociar(livro: Livro, cobranca: Cobranca, motivo: uuid.UUID) -> None:
    parcelas = [{"valor": "50.00", "vencimento": timezone.localdate() + timedelta(days=30)}]
    inadimplencia.renegociar(
        ator_id=livro.admin.id, cobranca_id=cobranca.id, motivo_id=motivo, parcelas=parcelas
    )


def _manter(livro: Livro, cobranca: Cobranca, motivo: uuid.UUID) -> None:
    inadimplencia.manter_divida(ator_id=livro.admin.id, cobranca_id=cobranca.id, motivo_id=motivo)


@pytest.mark.parametrize(
    ("decidir", "resultado"),
    [(_perdoar, "perdoada"), (_renegociar, "renegociada"), (_manter, "mantida")],
)
def test_a_decisao_da_divida_vai_em_portugues(decidir: Callable[..., None], resultado: str) -> None:
    livro = Livro()
    motivo = uuid.UUID(garantir_motivo(livro.c_admin, tipos.DECISAO_DIVIDA_DECIDIR, "Acordo da diretoria"))
    cobranca = livro.cobranca()
    rotina_diaria.executar(cobranca.vencimento + timedelta(days=60))
    cobranca.refresh_from_db()
    mail.outbox.clear()

    decidir(livro, cobranca, motivo)

    aviso = _aviso(livro.devedor, tipos.NOTIF_DIVIDA_DECIDIDA)
    assert aviso["texto"] == f"Sua dívida “Mensalidade” foi {resultado} (Acordo da diretoria)."
    _sem_codigo(aviso)


def test_o_aviso_da_cobranca_vencida_diz_atrasada() -> None:
    livro = Livro()
    cobranca = livro.cobranca()

    rotina_diaria.executar(cobranca.vencimento + timedelta(days=1))

    assert _aviso(livro.devedor, tipos.NOTIF_ATRASADA_DEVEDOR)["titulo"] == "Cobrança atrasada"


def _estornar_saida(livro: Livro) -> Any:
    saida = livro.saida_liquidada("1234.50")
    livro.estornar_saida(saida)
    return livro.solicitante


def _estornar_entrada(livro: Livro) -> Any:
    livro.estornar_entrada(livro.entrada_validada("1234.50"))
    return livro.fin


def _estornar_cobranca(livro: Livro) -> Any:
    livro.estornar_cobranca(livro.cobranca_paga("1234.50"))
    return livro.devedor


@pytest.mark.parametrize("estornar", [_estornar_saida, _estornar_entrada, _estornar_cobranca])
def test_o_valor_estornado_vai_em_reais(estornar: Callable[[Livro], Any]) -> None:
    interessado = estornar(Livro())

    texto = _aviso(interessado, tipos.NOTIF_REGISTRO_ESTORNADO)["texto"]
    assert "(R$ 1.234,50)" in texto


def test_o_aviso_da_entrada_abre_a_entrada_certa() -> None:
    livro = Livro()
    entrada: Entrada = livro.entrada_validada()
    livro.estornar_entrada(entrada)

    avisos = {
        _aviso(livro.validador, tipos.NOTIF_ENTRADA_REGISTRADA)["caminho"],
        _aviso(livro.fin, tipos.NOTIF_ENTRADA_DECIDIDA)["caminho"],
        _aviso(livro.fin, tipos.NOTIF_REGISTRO_ESTORNADO)["caminho"],
    }

    assert avisos == {f"/entradas?entrada={entrada.id}"}
