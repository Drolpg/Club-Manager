"""Autenticação pelo token de acesso da sessão do aplicativo (CA-07 a CA-11)."""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest

from acesso.domain import sessao_do_aplicativo as regras
from acesso.domain import token_de_acesso
from acesso.models import ModoDeEntrada, Plataforma, SessaoDoAplicativo, Usuario
from acesso.services import sessao_do_aplicativo as servico

pytestmark = pytest.mark.django_db

AGORA = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)
TEXTO_QUALQUER = "nao-e-um-token"


def _abrir(usuario: Usuario, agora: datetime = AGORA) -> tuple[SessaoDoAplicativo, str]:
    return servico.abrir(
        usuario=usuario,
        instalacao_id=uuid.uuid4(),
        plataforma=Plataforma.ANDROID,
        modelo="Pixel 8",
        modo=ModoDeEntrada.SENHA,
        agora=agora,
    )


# O serviço.


def test_token_valido_devolve_o_dono_e_a_sessao(diretor: Usuario) -> None:
    sessao, token = _abrir(diretor)

    resultado = servico.autenticar(token=token, agora=AGORA)

    assert resultado is not None
    assert resultado[0] == diretor
    assert resultado[1].pk == sessao.pk


def test_formato_invalido_nem_consulta_o_banco(django_assert_num_queries: Any) -> None:
    with django_assert_num_queries(0):
        assert servico.autenticar(token=TEXTO_QUALQUER, agora=AGORA) is None


def test_token_desconhecido_nao_vale(db: None) -> None:
    assert servico.autenticar(token=token_de_acesso.gerar(), agora=AGORA) is None


def test_sessao_encerrada_nao_vale(diretor: Usuario) -> None:
    sessao, token = _abrir(diretor)
    servico.sair(ator=diretor, sessao_id=sessao.id, agora=AGORA)

    assert servico.autenticar(token=token, agora=AGORA) is None


def test_sessao_vencida_nao_vale(diretor: Usuario) -> None:
    _, token = _abrir(diretor)

    assert servico.autenticar(token=token, agora=AGORA + regras.PRAZO_SEM_USO) is not None
    assert (
        servico.autenticar(token=token, agora=AGORA + regras.PRAZO_SEM_USO * 2 + timedelta(seconds=1)) is None
    )


def test_usuario_inativo_nao_vale(diretor: Usuario) -> None:
    _, token = _abrir(diretor)
    Usuario.objects.filter(pk=diretor.pk).update(situacao="INATIVO")

    assert servico.autenticar(token=token, agora=AGORA) is None


def test_ca11_o_ultimo_uso_e_gravado_no_maximo_uma_vez_no_intervalo(diretor: Usuario) -> None:
    sessao, token = _abrir(diretor)

    servico.autenticar(token=token, agora=AGORA + timedelta(minutes=4))
    assert SessaoDoAplicativo.objects.get(pk=sessao.pk).ultimo_uso_em == AGORA

    servico.autenticar(token=token, agora=AGORA + timedelta(minutes=5))
    assert SessaoDoAplicativo.objects.get(pk=sessao.pk).ultimo_uso_em == AGORA + timedelta(minutes=5)

    servico.autenticar(token=token, agora=AGORA + timedelta(minutes=9))
    assert SessaoDoAplicativo.objects.get(pk=sessao.pk).ultimo_uso_em == AGORA + timedelta(minutes=5)


def test_o_uso_renova_o_prazo(diretor: Usuario) -> None:
    _, token = _abrir(diretor)
    servico.autenticar(token=token, agora=AGORA + timedelta(days=29))

    assert servico.autenticar(token=token, agora=AGORA + timedelta(days=58)) is not None
