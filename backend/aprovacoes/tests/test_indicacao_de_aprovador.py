"""Se a indicação de aprovador é exigida e quem é elegível, antes do envio (RF-035; RN-007, RN-012).

A função pública responde com os mesmos fatos que o motor confere ao receber o pedido: cada caso compara a
resposta com `public.enviar`, sem indicado e com cada indicado possível. Só leitura: nada é gravado.
"""

import uuid

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from aprovacoes import public
from aprovacoes.domain.decisores import APROVADOR_INVALIDO, APROVADOR_NAO_INDICADO
from aprovacoes.tests.conftest import APROVAR_TESTE, AUTO_APROVAR, TIPO, TipoDeTeste, com_cargo, pedido
from kernel.errors import BusinessError
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db


def _codigo_do_envio(solicitante: Usuario, indicado: uuid.UUID | None = None) -> str | None:
    """O código com que o motor recusa o envio, ou `None` se ele aceita."""
    try:
        public.enviar(
            tipo=TIPO, conteudo=pedido(), solicitante_id=solicitante.id, aprovador_indicado_id=indicado
        )
    except BusinessError as erro:
        return erro.code
    return None


def _sem_escrita(usuario: Usuario) -> public.IndicacaoDeAprovador:
    with CaptureQueriesContext(connection) as consultas:
        indicacao = public.indicacao_de_aprovador(usuario.id, TIPO)
    escritas = [
        q["sql"] for q in consultas.captured_queries if not q["sql"].lstrip().upper().startswith("SELECT")
    ]
    assert escritas == []
    return indicacao


def test_quem_aprova_sem_auto_aprovacao_indica_alguem_que_o_motor_aceita(tipo_de_teste: TipoDeTeste) -> None:
    aprovador = com_cargo("apr", APROVAR_TESTE)
    outro = com_cargo("outro", APROVAR_TESTE)
    sem_cargo = apoio.criar_diretor("solto")
    apoio.conceder(sem_cargo, APROVAR_TESTE)
    com_cargo("comum")

    indicacao = _sem_escrita(aprovador)

    assert indicacao.exigida is True
    assert _codigo_do_envio(aprovador) == APROVADOR_NAO_INDICADO
    assert outro.id in indicacao.elegiveis
    assert aprovador.id not in indicacao.elegiveis
    assert sem_cargo.id not in indicacao.elegiveis
    for elegivel in indicacao.elegiveis:
        assert _codigo_do_envio(aprovador, elegivel) is None
    assert _codigo_do_envio(aprovador, aprovador.id) == APROVADOR_INVALIDO
    assert _codigo_do_envio(aprovador, sem_cargo.id) == APROVADOR_INVALIDO


def test_quem_nao_aprova_o_tipo_nao_indica(tipo_de_teste: TipoDeTeste) -> None:
    solicitante = com_cargo("sol")
    com_cargo("apr", APROVAR_TESTE)

    indicacao = _sem_escrita(solicitante)

    assert indicacao == public.IndicacaoDeAprovador(exigida=False, elegiveis=())
    assert _codigo_do_envio(solicitante) is None


def test_quem_tem_auto_aprovacao_nao_indica(tipo_de_teste: TipoDeTeste) -> None:
    auto = com_cargo("auto", APROVAR_TESTE, AUTO_APROVAR)
    outro = com_cargo("outro", APROVAR_TESTE)

    indicacao = _sem_escrita(auto)

    assert indicacao == public.IndicacaoDeAprovador(exigida=False, elegiveis=())
    assert _codigo_do_envio(auto, outro.id) == APROVADOR_INVALIDO
    assert _codigo_do_envio(auto) is None


def test_o_admin_recebe_a_mesma_resposta_que_o_envio_daria(tipo_de_teste: TipoDeTeste) -> None:
    admin = apoio.criar_admin("adm")
    com_cargo("outro", APROVAR_TESTE)

    indicacao = _sem_escrita(admin)

    assert indicacao.exigida is (_codigo_do_envio(admin) == APROVADOR_NAO_INDICADO)
    assert admin.id not in indicacao.elegiveis
    for elegivel in indicacao.elegiveis:
        assert _codigo_do_envio(admin, elegivel) is None


def test_os_elegiveis_vem_em_ordem_estavel(tipo_de_teste: TipoDeTeste) -> None:
    aprovador = com_cargo("apr", APROVAR_TESTE)
    com_cargo("bruno", APROVAR_TESTE)
    com_cargo("carla", APROVAR_TESTE)

    primeira = public.indicacao_de_aprovador(aprovador.id, TIPO)

    assert list(primeira.elegiveis) == sorted(primeira.elegiveis, key=str)
    assert public.indicacao_de_aprovador(aprovador.id, TIPO) == primeira


def test_tipo_desconhecido_e_erro_de_quem_chama(tipo_de_teste: TipoDeTeste) -> None:
    usuario = com_cargo("sol")

    with pytest.raises(ValueError, match="desconhecido"):
        public.indicacao_de_aprovador(usuario.id, "teste.inexistente")
