"""Quem propôs um evento ainda sem decisão não é anonimizado (RN-039)."""

import uuid
from typing import Any

import pytest

from acesso import public as acesso
from eventos.models import Evento
from eventos.services import eventos
from eventos.tests.conftest import aprovar, decidir, proposta
from kernel import events
from kernel.errors import BusinessError
from tests.apoio import Usuario

Papeis = dict[str, Usuario]


def _propor(papeis: Papeis, **mudar: Any) -> tuple[Evento, uuid.UUID]:
    evento = eventos.propor(ator_id=papeis["proponente"].id, **proposta(**mudar))
    assert evento.solicitacao_do_evento_id is not None
    return evento, evento.solicitacao_do_evento_id


def _pedir(usuario: Usuario) -> None:
    events.publish(acesso.AnonimizacaoPedida(usuario_id=usuario.id))


def test_evento_a_espera_de_decisao_impede_e_diz_quantos(papeis: Papeis) -> None:
    _propor(papeis)
    _, contestada = _propor(papeis, titulo="Festa junina")
    assert decidir(papeis["aprovador"], contestada, "contestar").status_code == 200

    with pytest.raises(BusinessError) as recusa:
        _pedir(papeis["proponente"])

    assert (recusa.value.code, recusa.value.status) == ("CONTA_COM_PENDENCIAS", 409)
    assert recusa.value.details == {"eventos": 2}
    assert papeis["proponente"].nome not in f"{recusa.value} {recusa.value.message}"


def test_o_evento_decidido_nao_impede(papeis: Papeis) -> None:
    _, aprovado = _propor(papeis)
    aprovar(papeis["aprovador"], aprovado)
    _, recusado = _propor(papeis, titulo="Festa junina")
    assert decidir(papeis["aprovador"], recusado, "recusar").status_code == 200
    cancelado, _ = _propor(papeis, titulo="Bingo")
    eventos.cancelar(ator_id=papeis["proponente"].id, evento_id=cancelado.id, motivo="Choveu")

    _pedir(papeis["proponente"])


def test_o_evento_aprovado_que_falta_orcar_nao_espera_decisao(papeis: Papeis) -> None:
    evento, solicitacao = _propor(papeis, envolve_custo=True)
    aprovar(papeis["aprovador"], solicitacao)
    evento.refresh_from_db()
    assert evento.situacao == "EM_APROVACAO"

    _pedir(papeis["proponente"])


def test_o_evento_de_outra_pessoa_nao_impede(papeis: Papeis) -> None:
    _propor(papeis)

    _pedir(papeis["aprovador"])
