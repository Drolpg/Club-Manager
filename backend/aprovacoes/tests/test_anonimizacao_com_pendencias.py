"""Quem tem pedido sem decisão não é anonimizado: ele ainda pode virar gasto em nome da pessoa (RN-039)."""

import dataclasses
import uuid

import pytest

from acesso import public as acesso
from aprovacoes import tipos
from aprovacoes.domain.transicoes import Situacao
from aprovacoes.tests.conftest import TipoDeTeste, enviada, levar_a
from kernel import events
from kernel.errors import BusinessError
from tests import apoio
from tests.apoio import SENHA, Usuario

IMPEDEM = ("EM_ANALISE", "CONTESTADA")


def _pedir(usuario_id: uuid.UUID) -> None:
    events.publish(acesso.AnonimizacaoPedida(usuario_id=usuario_id))


@pytest.mark.parametrize("situacao", IMPEDEM)
def test_solicitacao_sem_decisao_final_impede_e_diz_quantas(
    tipo_de_teste: TipoDeTeste, diretor_com_cargo: Usuario, situacao: str
) -> None:
    levar_a(enviada(diretor_com_cargo), situacao)
    enviada(diretor_com_cargo)

    with pytest.raises(BusinessError) as recusa:
        _pedir(diretor_com_cargo.id)

    assert (recusa.value.code, recusa.value.status) == ("CONTA_COM_PENDENCIAS", 409)
    assert recusa.value.details == {"solicitacoes": 2}
    assert diretor_com_cargo.nome not in f"{recusa.value} {recusa.value.message}"


@pytest.mark.parametrize("situacao", [s.value for s in Situacao if s.value not in IMPEDEM])
def test_nas_outras_situacoes_nao_impede(
    tipo_de_teste: TipoDeTeste, diretor_com_cargo: Usuario, situacao: str
) -> None:
    levar_a(enviada(diretor_com_cargo), situacao)

    _pedir(diretor_com_cargo.id)


def test_o_pedido_de_outra_pessoa_nao_impede(
    tipo_de_teste: TipoDeTeste, diretor_com_cargo: Usuario, aprovador: Usuario
) -> None:
    enviada(diretor_com_cargo)

    _pedir(aprovador.id)


def test_o_que_outro_modulo_conduz_e_contado_por_ele(
    tipo_de_teste: TipoDeTeste, diretor_com_cargo: Usuario
) -> None:
    """Como o evento, que tem a própria recusa: aqui, ele seria contado como gasto."""
    enviada(diretor_com_cargo)
    tipo = tipos.obter_tipo(tipo_de_teste.codigo)
    assert tipo is not None
    # A fixture tira o tipo do registro no fim.
    tipos._tipos_de_solicitacao[tipo.codigo] = dataclasses.replace(tipo, so_pelo_modulo_dono=True)

    _pedir(diretor_com_cargo.id)


def test_pela_rota_o_pedido_segura_a_conta_ate_ser_decidido(
    tipo_de_teste: TipoDeTeste, diretor_com_cargo: Usuario, admin: Usuario
) -> None:
    pessoa, solicitacao = diretor_com_cargo, enviada(diretor_com_cargo)
    corpo = {"pedido_em": "2026-03-09", "nome_de_usuario": pessoa.nome_de_usuario, "senha": SENHA}
    client, conta = apoio.cliente_de(admin), f"/api/v1/acesso/usuarios/{pessoa.id}/"
    assert client.post(f"{conta}desativar/").status_code == 200

    recusada = client.post(f"{conta}anonimizar/", corpo)

    assert (recusada.status_code, recusada.json()["error"]["details"]) == (409, {"solicitacoes": 1})
    depois = acesso.usuario_por_id(pessoa.id)
    assert depois is not None
    assert depois.nome == pessoa.nome

    levar_a(solicitacao, "RECUSADA")
    assert client.post(f"{conta}anonimizar/", corpo).json()["anonimizado"] is True
