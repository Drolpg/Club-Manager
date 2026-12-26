"""O registro do aparelho não escreve o token de push no log, aceito ou recusado (RF-157, RNF-07; ADR-024)."""

import logging
import uuid

import pytest
from rest_framework.test import APIClient

from tests.apoio import SENHA, Usuario

pytestmark = pytest.mark.django_db

ENTRAR_NO_APP = "/api/v1/acesso/app/sessao/"
APARELHOS = "/api/v1/notificacoes/aparelhos/"
# Endereço de entrega inventado, como o provedor daria a um aparelho.
ENTREGA = "fcm:entrega-que-nao-vai-para-o-log"


def _no_app(usuario: Usuario) -> APIClient:
    aparelho = {"instalacao_id": str(uuid.uuid4()), "plataforma": "ANDROID", "modelo": "Pixel 8"}
    resposta = APIClient().post(
        ENTRAR_NO_APP, {"identificador": usuario.nome_de_usuario, "senha": SENHA, "aparelho": aparelho}
    )
    assert resposta.status_code == 200, resposta.content
    cliente = APIClient()
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {resposta.json()['token_de_acesso']}")
    return cliente


@pytest.mark.parametrize(
    ("enviado", "status"),
    [pytest.param(ENTREGA, 204, id="aceito"), pytest.param(f"{ENTREGA} com espaço", 400, id="recusado")],
)
def test_o_registro_nao_escreve_o_token_de_push_no_log(
    diretor: Usuario, caplog: pytest.LogCaptureFixture, enviado: str, status: int
) -> None:
    cliente = _no_app(diretor)
    caplog.set_level(logging.DEBUG)

    resposta = cliente.post(APARELHOS, {"token_de_push": enviado, "plataforma": "ANDROID"})

    assert resposta.status_code == status
    # O registro inteiro, e não só a mensagem: os campos extras também vão para o log estruturado.
    escrito = " ".join(str(registro.__dict__) for registro in caplog.records) + caplog.text
    assert ENTREGA not in escrito
