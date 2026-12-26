"""`parada` na lista e na fila: o mesmo corte do lembrete a quem decide (RF-121), só em análise."""

from collections.abc import Iterator
from datetime import datetime, timedelta
from typing import Any
from unittest import mock
from zoneinfo import ZoneInfo

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from aprovacoes.models import Solicitacao
from aprovacoes.services.lembretes import LEMBRETE, lembrar_paradas
from aprovacoes.tests.conftest import SOLICITACOES, enviada, levar_a, pedido
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

FILA = "/api/v1/aprovacoes/fila/"
ENVIO = datetime(2026, 11, 10, 12, 0, tzinfo=ZoneInfo("America/Sao_Paulo"))
UM_SEGUNDO = timedelta(seconds=1)


@pytest.fixture
def relogio() -> Iterator[mock.MagicMock]:
    with mock.patch.object(timezone, "now", return_value=ENVIO) as agora:
        yield agora


def _cliente(usuario: Usuario) -> APIClient:
    # À força: a sessão confere o horário, e o relógio aqui é fixo.
    client = APIClient()
    client.force_authenticate(user=usuario)
    return client


def _parada(usuario: Usuario, url: str) -> bool:
    resposta = _cliente(usuario).get(url)
    assert resposta.status_code == 200, resposta.content
    corpo: Any = resposta.json()
    (item,) = corpo if isinstance(corpo, list) else corpo["itens"]
    assert isinstance(item["parada"], bool)
    return bool(item["parada"])


@pytest.mark.parametrize("url", [FILA, SOLICITACOES])
def test_parada_vira_no_mesmo_instante_do_lembrete(
    relogio: mock.MagicMock, aprovador: Usuario, diretor_com_cargo: Usuario, url: str
) -> None:
    enviada(diretor_com_cargo)

    relogio.return_value = ENVIO + LEMBRETE - UM_SEGUNDO
    assert (_parada(aprovador, url), lembrar_paradas(relogio.return_value)) == (False, 0)

    relogio.return_value = ENVIO + LEMBRETE
    assert (_parada(aprovador, url), lembrar_paradas(relogio.return_value)) == (True, 1)
    # Continua parada depois de o lembrete sair.
    assert _parada(aprovador, url) is True


@pytest.mark.parametrize(
    "situacao",
    ["RETIRADA", "CONTESTADA", "RECUSADA", "APROVADA", "EM_EXECUCAO", "ENCERRADA", "CANCELADA"],
)
def test_fora_de_analise_nunca_esta_parada(
    relogio: mock.MagicMock, aprovador: Usuario, diretor_com_cargo: Usuario, situacao: str
) -> None:
    levar_a(enviada(diretor_com_cargo), situacao)
    relogio.return_value = ENVIO + timedelta(days=30)

    assert _parada(aprovador, SOLICITACOES) is False


def test_o_reenvio_recomeca_a_contagem(
    relogio: mock.MagicMock, aprovador: Usuario, diretor_com_cargo: Usuario
) -> None:
    solicitacao: Solicitacao = levar_a(enviada(diretor_com_cargo), "RETIRADA")
    relogio.return_value = ENVIO + timedelta(days=10)
    reenvio = _cliente(diretor_com_cargo).post(
        f"{SOLICITACOES}{solicitacao.id}/reenviar/", {"conteudo": pedido()}, format="json"
    )
    assert reenvio.status_code == 200, reenvio.content
    assert _parada(aprovador, FILA) is False

    relogio.return_value += LEMBRETE
    assert _parada(aprovador, FILA) is True
