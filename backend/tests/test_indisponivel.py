"""Com o Redis fora do ar, entrar responde 503 e depressa, sem deixar tentar sem contar (RNF-10)."""

import logging
import socket
import time
from collections.abc import Iterator

import pytest
from django.test import override_settings
from rest_framework.test import APIClient

from config import settings as producao
from kernel import rate_limit
from kernel.errors import BusinessError
from tests.apoio import Usuario

LOGIN = "/api/v1/acesso/app/sessao/"


@pytest.fixture
def porta_muda() -> Iterator[int]:
    """Aceita a conexão e nunca responde, como um Redis travado."""
    with socket.socket() as servidor:
        servidor.bind(("127.0.0.1", 0))
        servidor.listen()
        yield servidor.getsockname()[1]


@pytest.fixture
def porta_fechada() -> int:
    with socket.socket() as livre:
        livre.bind(("127.0.0.1", 0))
        return int(livre.getsockname()[1])


def _redis_em(porta: int) -> dict[str, object]:
    """O cache de produção, apontado para outro endereço."""
    return {"default": {**producao.CACHES["default"], "LOCATION": f"redis://127.0.0.1:{porta}/0"}}


def _entrar(porta: int, admin: Usuario) -> tuple[int, str, float]:
    with override_settings(CACHES=_redis_em(porta)):
        inicio = time.monotonic()
        resposta = APIClient(raise_request_exception=False).post(
            LOGIN,
            {
                "identificador": admin.nome_de_usuario,
                "senha": "senha-errada",
                "aparelho": {"id": "abcdefgh12345678", "nome": "Celular", "plataforma": "ANDROID"},
            },
            format="json",
        )
        return resposta.status_code, resposta.json()["error"]["code"], time.monotonic() - inicio


@pytest.mark.django_db
def test_redis_desligado_responde_503(admin: Usuario, porta_fechada: int) -> None:
    status, codigo, demora = _entrar(porta_fechada, admin)

    assert (status, codigo) == (503, "INDISPONIVEL")
    assert demora < 2


@pytest.mark.django_db
def test_redis_travado_responde_503_sem_prender_quem_espera(admin: Usuario, porta_muda: int) -> None:
    status, codigo, demora = _entrar(porta_muda, admin)

    assert (status, codigo) == (503, "INDISPONIVEL")
    assert demora < 6


def test_as_funcoes_viram_indisponivel_e_o_log_nao_leva_quem_tentou(
    porta_fechada: int, caplog: pytest.LogCaptureFixture
) -> None:
    with override_settings(CACHES=_redis_em(porta_fechada)), caplog.at_level(logging.ERROR):
        for chamada in (
            lambda: rate_limit.hit("login", "bia@exemplo.com", window=60),
            lambda: rate_limit.exceeded("login", "bia@exemplo.com", limit=5),
            lambda: rate_limit.reset("login", "bia@exemplo.com"),
        ):
            with pytest.raises(BusinessError) as recusa:
                chamada()
            assert (recusa.value.code, recusa.value.status) == ("INDISPONIVEL", 503)

    assert "login" in caplog.text
    assert "bia" not in caplog.text
