"""Conta com cobrança ou saída em andamento não é anonimizada: ainda é preciso falar com a pessoa (RN-039)."""

import uuid
from collections.abc import Callable
from typing import Any

import pytest

from acesso import public as acesso
from acesso.services import usuarios
from financeiro.models import Cobranca, Saida
from financeiro.tests.apoio_lancamentos import Livro
from financeiro.tests.conftest import erro
from kernel import events
from kernel.errors import BusinessError
from tests.apoio import SENHA

pytestmark = pytest.mark.django_db

Montagem = Callable[[Livro], Any]


def _pedir(usuario_id: uuid.UUID) -> None:
    events.publish(acesso.AnonimizacaoPedida(usuario_id=usuario_id))


def _recusa(usuario_id: uuid.UUID) -> BusinessError:
    with pytest.raises(BusinessError) as recusa:
        _pedir(usuario_id)
    return recusa.value


def _em_validacao(livro: Livro) -> None:
    livro.registrar_pagamento(livro.cobranca())


def _atrasada(livro: Livro) -> None:
    Cobranca.objects.filter(pk=livro.cobranca().pk).update(situacao="ATRASADA")


def _com_recurso_enviado(livro: Livro) -> Saida:
    saida = livro.saida()
    livro.enviar(saida, "300.00")
    return saida


def _em_conferencia(livro: Livro) -> None:
    livro.prestar(_com_recurso_enviado(livro), "300.00")


@pytest.mark.parametrize(
    ("situacao", "montar"),
    [("ABERTA", Livro.cobranca), ("EM_VALIDACAO", _em_validacao), ("ATRASADA", _atrasada)],
)
def test_cobranca_em_andamento_impede(situacao: str, montar: Montagem) -> None:
    livro = Livro()
    montar(livro)
    assert Cobranca.objects.get().situacao == situacao

    recusa = _recusa(livro.devedor.id)

    assert (recusa.code, recusa.status) == ("CONTA_COM_PENDENCIAS", 409)
    assert recusa.details == {"cobrancas": 1, "saidas": 0}


@pytest.mark.parametrize(
    ("situacao", "montar"),
    [
        ("AGUARDANDO_ENVIO", Livro.saida),
        ("RECURSO_ENVIADO", _com_recurso_enviado),
        ("EM_CONFERENCIA", _em_conferencia),
    ],
)
def test_saida_em_andamento_impede(situacao: str, montar: Montagem) -> None:
    livro = Livro()
    montar(livro)
    assert Saida.objects.get().situacao == situacao

    recusa = _recusa(livro.solicitante.id)

    assert (recusa.code, recusa.status) == ("CONTA_COM_PENDENCIAS", 409)
    assert recusa.details == {"cobrancas": 0, "saidas": 1}


def test_a_recusa_conta_as_duas_pendencias_e_nao_cita_a_pessoa() -> None:
    livro = Livro()
    livro.cobranca(devedor=livro.solicitante)
    livro.cobranca(devedor=livro.solicitante)
    livro.saida()

    recusa = _recusa(livro.solicitante.id)

    assert recusa.details == {"cobrancas": 2, "saidas": 1}
    assert livro.solicitante.nome not in f"{recusa} {recusa.message} {recusa.details}"


def _cobranca_paga(livro: Livro) -> None:
    livro.cobranca_paga()


def _cobranca_isenta(livro: Livro) -> None:
    livro.isentar(livro.cobranca())


def _cobranca_cancelada(livro: Livro) -> None:
    livro.cancelar(livro.cobranca())


def _cobranca_estornada(livro: Livro) -> None:
    livro.estornar_cobranca(livro.cobranca_paga())


def _saida_liquidada(livro: Livro) -> None:
    livro.saida_liquidada()


def _saida_estornada(livro: Livro) -> None:
    livro.estornar_saida(livro.saida_liquidada())


@pytest.mark.parametrize(
    "montar",
    [
        _cobranca_paga,
        _cobranca_isenta,
        _cobranca_cancelada,
        _cobranca_estornada,
        _saida_liquidada,
        _saida_estornada,
    ],
)
def test_o_que_ja_terminou_nao_impede(montar: Montagem) -> None:
    livro = Livro()
    montar(livro)

    _pedir(livro.devedor.id)
    _pedir(livro.solicitante.id)


def test_a_pendencia_de_outra_pessoa_nao_impede() -> None:
    livro = Livro()
    livro.cobranca()
    livro.saida()

    # Quem cobra, quem aprova e quem envia não devem nada por isso.
    for pessoa in (livro.fin, livro.validador, livro.admin):
        _pedir(pessoa.id)


def test_pela_rota_a_pendencia_segura_a_conta_inteira_ate_ser_resolvida() -> None:
    livro = Livro()
    cobranca, pessoa = livro.cobranca(), livro.devedor
    usuarios.desativar(ator=livro.admin, usuario_id=pessoa.id)
    corpo = {"pedido_em": "2026-03-09", "nome_de_usuario": pessoa.nome_de_usuario, "senha": SENHA}
    rota = f"/api/v1/acesso/usuarios/{pessoa.id}/anonimizar/"

    recusada = livro.c_admin.post(rota, corpo)

    assert erro(recusada) == (409, "CONTA_COM_PENDENCIAS")
    depois = acesso.usuario_por_id(pessoa.id)
    assert depois is not None
    assert (depois.nome, depois.email) == (pessoa.nome, pessoa.email)

    livro.cancelar(cobranca)
    assert livro.c_admin.post(rota, corpo).json()["anonimizado"] is True
