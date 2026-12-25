"""O Google lento e o Redis fora do ar não prendem a API, que tem só dois processos."""

import socket
import time
import uuid
from collections.abc import Iterator
from typing import Any
from unittest import mock

import pytest
from django.db import connection
from django.test import override_settings
from rest_framework.test import APIClient

from acesso.google import CredencialGoogleInvalida, IdentidadeGoogle, VerificadorGoogleReal
from acesso.models import Usuario
from config import settings as producao
from tests.apoio import SENHA

SESSAO = "/api/v1/acesso/sessao/"


@pytest.fixture
def porta_muda() -> Iterator[int]:
    """Aceita a conexão e nunca responde, como um servidor travado."""
    with socket.create_server(("127.0.0.1", 0)) as servidor:
        yield servidor.getsockname()[1]


def test_o_google_que_nao_responde_solta_a_requisicao_em_segundos(porta_muda: int) -> None:
    verificador = VerificadorGoogleReal(client_id="123.apps.googleusercontent.com")
    inicio = time.monotonic()

    with (
        mock.patch("google.oauth2.id_token._GOOGLE_OAUTH2_CERTS_URL", f"http://127.0.0.1:{porta_muda}/"),
        pytest.raises(CredencialGoogleInvalida),
    ):
        verificador.verificar("e30.e30.e30")

    assert time.monotonic() - inicio < 10


@pytest.mark.django_db(transaction=True)
def test_a_conversa_com_o_google_acontece_fora_da_transacao() -> None:
    em_transacao: list[bool] = []

    def verificar(_credencial: str) -> IdentidadeGoogle:
        em_transacao.append(connection.in_atomic_block)
        return IdentidadeGoogle(sub="sub", email="ninguem@exemplo.com", nome="")

    aparelho = {"instalacao_id": str(uuid.uuid4()), "plataforma": "ANDROID", "modelo": "Pixel 8"}
    entrada = {"credencial": "x", "aparelho": aparelho}
    cadastro = {
        **entrada,
        "token": "nao-existe",
        "nome": "Caio Convidado",
        "nome_de_usuario": "caio",
        "telefone": "11977776666",
        "senha": SENHA,
    }

    with mock.patch("acesso.services.google.obter_verificador") as obter:
        obter.return_value.verificar = verificar
        for raiz in ("/api/v1/acesso/", "/api/v1/acesso/app/"):
            assert APIClient().post(f"{raiz}sessao/google/", entrada, format="json").status_code == 403
            assert APIClient().post(f"{raiz}cadastros/google/", cadastro, format="json").status_code == 404

    assert em_transacao == [False] * 4


def _redis_na_porta(porta: int) -> dict[str, Any]:
    # Os testes trocam o cache por um em memória: aqui vale a configuração de verdade.
    padrao = producao.CACHES["default"]
    return {"default": {**padrao, "LOCATION": f"redis://127.0.0.1:{porta}/0"}}


@pytest.mark.django_db
def test_o_redis_que_nao_responde_solta_o_login_em_segundos(diretor: Usuario, porta_muda: int) -> None:
    """O contador de tentativas fica no Redis: sem ele, ninguém entra, mas a requisição não fica presa."""
    cliente = APIClient(raise_request_exception=False)

    with override_settings(CACHES=_redis_na_porta(porta_muda)):
        inicio = time.monotonic()
        resposta = cliente.post(SESSAO, {"identificador": "bia", "senha": SENHA})
        duracao = time.monotonic() - inicio

    assert resposta.status_code == 500
    assert resposta.json()["error"]["code"] == "INTERNAL_ERROR"
    assert duracao < 10


@pytest.mark.django_db
def test_quem_ja_entrou_continua_com_o_redis_fora_do_ar(diretor: Usuario, porta_muda: int) -> None:
    cliente = APIClient()
    assert cliente.post(SESSAO, {"identificador": "bia", "senha": SENHA}).status_code == 200

    with override_settings(CACHES=_redis_na_porta(porta_muda)):
        assert cliente.get(SESSAO).json()["usuario"]["id"] == str(diretor.id)
