"""Senhas erradas ao mesmo tempo não passam do limite: a tentativa conta antes da conferência (ADR-032)."""

import threading
import time
from collections import Counter
from collections.abc import Iterator
from typing import Any
from unittest import mock

import pytest
from django.core.cache import cache
from django.db import connection
from redis.exceptions import ConnectionError as RedisForaDoAr
from rest_framework.test import APIClient

from acesso.models import Situacao, Usuario
from acesso.services import sessao
from acesso.tests.conftest import criar_diretor
from tests.apoio import SENHA

SITE = "/api/v1/acesso/sessao/"
ERRADA = "errada-de-proposito"
JUNTOS = 16
DEMORA = 0.3


def _entrar(lugar: str = "203.0.113.7", texto: str = SENHA, quem: str = "bia") -> Any:
    cliente = APIClient(REMOTE_ADDR=lugar, raise_request_exception=False)
    return cliente.post(SITE, {"identificador": quem, "senha": texto}, format="json")


def _errar_juntos(lugares: list[str], quem: str = "bia") -> Counter[int]:
    """Um pedido por lugar, cada um na sua thread e na sua conexão, soltos no mesmo instante."""
    largada = threading.Barrier(len(lugares))
    respostas: list[int] = []

    def errar(lugar: str) -> None:
        try:
            largada.wait(timeout=30)
            respostas.append(_entrar(lugar, ERRADA, quem).status_code)
        finally:
            connection.close()

    threads = [threading.Thread(target=errar, args=(lugar,)) for lugar in lugares]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=60)
    assert len(respostas) == len(lugares)
    return Counter(respostas)


@pytest.fixture
def conferidas() -> Iterator[list[str]]:
    """As senhas conferidas, com uma demora como a do Argon2 da produção: o dos testes é quase instantâneo."""
    vistas: list[str] = []
    original = Usuario.check_password

    def conferir(usuario: Usuario, senha: str) -> bool:
        vistas.append(senha)
        time.sleep(DEMORA)
        return original(usuario, senha)

    with mock.patch.object(Usuario, "check_password", conferir):
        yield vistas


@pytest.mark.django_db(transaction=True)
def test_erradas_ao_mesmo_tempo_so_conferem_cinco(conferidas: list[str]) -> None:
    criar_diretor("bia")

    assert _errar_juntos(["203.0.113.7"] * JUNTOS) == {401: 5, 429: JUNTOS - 5}
    assert len(conferidas) == 5
    # O lugar segue bloqueado, e o dono entra de outro.
    assert _entrar().status_code == 429
    assert _entrar("198.51.100.4").status_code == 200


@pytest.mark.django_db(transaction=True)
def test_de_muitos_lugares_ao_mesmo_tempo_vale_o_teto_da_conta(conferidas: list[str]) -> None:
    criar_diretor("bia")

    with mock.patch.object(sessao, "LIMITE_DA_CONTA", 6):
        respostas = _errar_juntos([f"203.0.113.{n}" for n in range(1, JUNTOS + 1)])

    assert respostas == {401: 6, 429: JUNTOS - 6}
    assert len(conferidas) == 6


@pytest.mark.django_db(transaction=True)
def test_conta_que_nao_existe_responde_igual_aos_pedidos_simultaneos() -> None:
    with mock.patch.object(Usuario, "set_password", side_effect=lambda _: time.sleep(DEMORA)) as calculada:
        respostas = _errar_juntos(["203.0.113.7"] * JUNTOS, "ninguem")

    assert respostas == {401: 5, 429: JUNTOS - 5}
    assert calculada.call_count == 5


def test_quem_acerta_na_quinta_entra_e_recomeca_do_zero(diretor: Usuario) -> None:
    for _rodada in range(2):
        for _vez in range(4):
            assert _entrar(texto=ERRADA).status_code == 401
        assert _entrar().status_code == 200


def test_o_acerto_nao_conta_no_teto_da_conta(diretor: Usuario) -> None:
    with mock.patch.object(sessao, "LIMITE_DA_CONTA", 2):
        for _vez in range(4):
            assert _entrar().status_code == 200
        assert _entrar(texto=ERRADA).status_code == 401
        for _vez in range(4):
            assert _entrar().status_code == 200


def test_barrado_pelo_teto_da_conta_nao_gasta_as_tentativas_do_lugar(diretor: Usuario) -> None:
    """Passado o bloqueio da conta, o dono entra: insistir durante ele não o prende no próprio lugar."""
    with mock.patch.object(sessao, "LIMITE_DA_CONTA", 1):
        assert _entrar("198.51.100.4", ERRADA).status_code == 401
        for _vez in range(7):
            assert _entrar().status_code == 429

    assert _entrar().status_code == 200


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("situacao", "status"), [(Situacao.AGUARDANDO_VERIFICACAO, 403), (Situacao.INATIVO, 401)]
)
def test_senha_certa_de_conta_que_nao_entra_continua_sem_contar(situacao: Situacao, status: int) -> None:
    criar_diretor("bia", situacao)

    assert [_entrar().status_code for _vez in range(7)] == [status] * 7


def test_cache_que_cai_depois_de_conferir_a_senha_responde_503(diretor: Usuario) -> None:
    with (
        mock.patch.object(cache, "decr", side_effect=RedisForaDoAr),
        mock.patch.object(cache, "delete", side_effect=RedisForaDoAr),
    ):
        resposta = _entrar()

    assert (resposta.status_code, resposta.json()["error"]["code"]) == (503, "INDISPONIVEL")
