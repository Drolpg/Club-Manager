"""Reenvio e recuperação com a fila fora do ar: nada revela que a conta existe (RN-025)."""

import uuid
from typing import Any
from unittest import mock

import pytest
from kombu.exceptions import OperationalError
from rest_framework.test import APIClient

from acesso import tasks
from acesso.models import Situacao
from tests.apoio import criar_diretor

pytestmark = pytest.mark.django_db

REENVIAR, RECUPERAR = "verificacoes/reenviar/", "senhas/recuperar/"
CASOS = [
    (REENVIAR, "identificador", tasks.enviar_email_de_verificacao, Situacao.AGUARDANDO_VERIFICACAO),
    (RECUPERAR, "email", tasks.enviar_email_de_recuperacao, Situacao.ATIVO),
]


@pytest.mark.parametrize("base", ["/api/v1/acesso/", "/api/v1/acesso/app/"])
@pytest.mark.parametrize(("rota", "campo", "tarefa", "situacao"), CASOS)
def test_a_resposta_e_a_mesma_exista_a_conta_ou_nao(
    base: str, rota: str, campo: str, tarefa: Any, situacao: Situacao, caplog: pytest.LogCaptureFixture
) -> None:
    usuario = criar_diretor("caio", situacao)
    with mock.patch.object(tarefa, "delay", side_effect=OperationalError("fila fora do ar")) as delay:
        existe = APIClient().post(base + rota, {campo: usuario.email})
        inexistente = APIClient().post(base + rota, {campo: "ninguem@exemplo.com"})

    assert (existe.status_code, existe.content) == (204, b"")
    assert (inexistente.status_code, inexistente.content) == (204, b"")
    # As duas tentam a fila: sem isso, o tempo da resposta diria qual conta existe.
    assert delay.call_count == 2
    assert caplog.text.count("OperationalError: fila fora do ar") == 2
    for pessoal in (usuario.email, usuario.nome, usuario.telefone, "ninguem@exemplo.com"):
        assert pessoal not in caplog.text


@pytest.mark.parametrize(("rota", "campo", "tarefa", "situacao"), CASOS)
def test_a_conta_inexistente_agenda_um_id_que_nao_e_de_ninguem_e_segue_o_mesmo_limite(
    rota: str, campo: str, tarefa: Any, situacao: Situacao
) -> None:
    usuario = criar_diretor("caio", situacao)
    with mock.patch.object(tarefa, "delay") as delay:
        for _ in range(4):
            APIClient().post(f"/api/v1/acesso/{rota}", {campo: "ninguem@exemplo.com"})

    ids = [uuid.UUID(chamada.args[0]) for chamada in delay.call_args_list]
    assert len(set(ids)) == 3
    assert usuario.id not in ids
