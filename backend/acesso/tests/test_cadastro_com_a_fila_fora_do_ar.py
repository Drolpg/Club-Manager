"""O cadastro já gravado não vira erro quando a fila está fora do ar (ADR-006)."""

from unittest import mock

import pytest
from django.db import transaction
from kombu.exceptions import OperationalError
from rest_framework.test import APIClient

from acesso import tasks
from acesso.models import Convite, Usuario
from acesso.services import cadastro
from acesso.tests.conftest import SENHA
from kernel import fila
from tests.apoio import cliente_de, criar_admin

pytestmark = pytest.mark.django_db(transaction=True)

BASE = "/api/v1/acesso/"


def test_o_cadastro_responde_201_e_a_falha_vai_para_o_log_sem_dado_pessoal(
    caplog: pytest.LogCaptureFixture,
) -> None:
    token = cliente_de(criar_admin()).post(f"{BASE}convites/").json()["link"].rsplit("/", 1)[1]
    dados = {
        "token": token,
        "nome": "Caio Convidado",
        "nome_de_usuario": "caio",
        "telefone": "11977776666",
        "email": "caio@exemplo.com",
        "senha": SENHA,
    }

    with mock.patch.object(
        tasks.enviar_email_de_verificacao, "delay", side_effect=OperationalError("fila fora do ar")
    ) as delay:
        resposta = APIClient().post(f"{BASE}cadastros/", dados)

    assert resposta.status_code == 201, resposta.content
    delay.assert_called_once()
    assert Usuario.objects.filter(nome_de_usuario="caio").exists()
    assert Convite.objects.get().usado_em is not None
    assert "fila fora do ar" in caplog.text
    for pessoal in ("caio@exemplo.com", "Caio Convidado", "11977776666", token, SENHA):
        assert pessoal not in caplog.text


def test_o_email_de_verificacao_e_tentado_mesmo_depois_de_outra_tarefa_falhar() -> None:
    """Ninguém repõe este e-mail: ele não pode ser pulado porque a fila já falhou na mesma transação."""
    token = cliente_de(criar_admin()).post(f"{BASE}convites/").json()["link"].rsplit("/", 1)[1]
    fora_do_ar = OperationalError("fila fora do ar")
    outra = mock.Mock(**{"delay.side_effect": fora_do_ar})
    outra.name = "outra.tarefa"

    with (
        mock.patch.object(tasks.enviar_email_de_verificacao, "delay", side_effect=fora_do_ar) as delay,
        transaction.atomic(),
    ):
        fila.agendar(outra, "1")
        usuario = cadastro.cadastrar(
            token=token,
            nome="Caio Convidado",
            nome_de_usuario="caio",
            telefone="11977776666",
            email="caio@exemplo.com",
            senha=SENHA,
        )

    outra.delay.assert_called_once_with("1")
    delay.assert_called_once_with(str(usuario.id))
