"""Com a fila fora do ar, a operação já gravada responde sem erro, e a varredura repõe os envios (RNF-10)."""

import uuid
from collections.abc import Iterator
from datetime import timedelta
from unittest import mock

import pytest
from django.test import override_settings
from django.utils import timezone
from kombu.exceptions import OperationalError
from rest_framework.test import APIClient

from notificacoes import tasks
from notificacoes.models import EnvioDePush, Notificacao, SituacaoDoEmail, SituacaoDoPush
from notificacoes.services import aparelhos, varredura
from tests.apoio import SENHA, Usuario, cliente_de, criar_admin, criar_diretor

pytestmark = pytest.mark.django_db(transaction=True)

FALSO = "notificacoes.tests.provedor_de_push_falso.ProvedorDePushFalso"


@pytest.fixture(autouse=True)
def _provedor() -> Iterator[None]:
    with override_settings(PROVEDOR_DE_PUSH=FALSO):
        yield


def _com_aparelho(usuario: Usuario) -> None:
    aparelho = {"instalacao_id": str(uuid.uuid4()), "plataforma": "ANDROID", "modelo": "Pixel 8"}
    corpo = {"identificador": usuario.nome_de_usuario, "senha": SENHA, "aparelho": aparelho}
    resposta = APIClient().post("/api/v1/acesso/app/sessao/", corpo)
    sessao_id = uuid.UUID(resposta.json()["sessao"]["id"])
    aparelhos.registrar(
        usuario_id=usuario.id, sessao_id=sessao_id, token_de_push=f"fcm:{sessao_id}", plataforma="ANDROID"
    )


def test_a_operacao_gravada_responde_200_e_a_varredura_repoe_os_dois_envios(
    caplog: pytest.LogCaptureFixture,
) -> None:
    cliente, diretor = cliente_de(criar_admin()), criar_diretor()
    _com_aparelho(diretor)
    fora_do_ar = OperationalError("fila fora do ar")

    with (
        mock.patch.object(tasks.enviar_email, "delay", side_effect=fora_do_ar) as email,
        mock.patch.object(tasks.enviar_push, "delay", side_effect=fora_do_ar) as push,
    ):
        resposta = cliente.post(f"/api/v1/acesso/usuarios/{diretor.id}/tornar-admin/")

    assert resposta.status_code == 200, resposta.content
    # A falha do primeiro agendamento não impede o seguinte.
    assert (email.call_count, push.call_count) == (1, 1)
    diretor.refresh_from_db()
    assert diretor.admin is True
    notificacao = Notificacao.objects.get(destinatario_id=diretor.id)
    envio = EnvioDePush.objects.get(notificacao=notificacao)
    assert (notificacao.email_situacao, envio.situacao) == (SituacaoDoEmail.PENDENTE, SituacaoDoPush.PENDENTE)
    assert caplog.text.count("fila fora do ar") >= 2
    for pessoal in (diretor.email, diretor.nome, diretor.telefone, "fcm:"):
        assert pessoal not in caplog.text

    with (
        mock.patch.object(tasks.enviar_email, "delay") as email,
        mock.patch.object(tasks.enviar_push, "delay") as push,
    ):
        varredura.varrer(agora=timezone.now() + timedelta(minutes=31))
    email.assert_called_once_with(str(notificacao.id))
    push.assert_called_once_with(str(envio.id))
