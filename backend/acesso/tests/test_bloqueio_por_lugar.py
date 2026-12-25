"""Errar a senha de alguém bloqueia só o lugar de onde vieram os erros, e não o dono da conta (ADR-032)."""

from typing import Any
from unittest import mock

import pytest
from rest_framework.test import APIClient

from acesso.models import Usuario
from acesso.services import senha, sessao
from tests.apoio import SENHA

SITE = "/api/v1/acesso/sessao/"
NOVA = "bateria-correta-girafa"


def _entrar(lugar: str, texto: str = SENHA) -> Any:
    return APIClient(REMOTE_ADDR=lugar).post(SITE, {"identificador": "bia", "senha": texto}, format="json")


def _errar(lugar: str, vezes: int) -> None:
    for _ in range(vezes):
        assert _entrar(lugar, "errada-de-proposito").status_code == 401


def test_quem_erra_de_fora_nao_bloqueia_o_dono(diretor: Usuario) -> None:
    _errar("203.0.113.7", 5)

    assert _entrar("203.0.113.7").status_code == 429
    assert _entrar("198.51.100.4").status_code == 200


def test_trocar_de_endereco_dentro_da_mesma_rede_ipv6_nao_recomeca(diretor: Usuario) -> None:
    for vez in range(5):
        _errar(f"2001:db8:1:2::{vez + 1}", 1)

    assert _entrar("2001:db8:1:2:ffff::9").status_code == 429
    assert _entrar("2001:db8:1:3::1").status_code == 200


def test_de_muitos_lugares_a_conta_tem_um_teto(diretor: Usuario) -> None:
    with mock.patch.object(sessao, "LIMITE_DA_CONTA", 8):
        _errar("203.0.113.1", 4)
        # O dono entrar não recomeça a soma de quem está tentando.
        assert _entrar("198.51.100.4").status_code == 200
        _errar("203.0.113.2", 4)

        assert _entrar("198.51.100.4").status_code == 429


def test_redefinir_a_senha_desbloqueia_em_todo_lugar(diretor: Usuario) -> None:
    with mock.patch.object(sessao, "LIMITE_DA_CONTA", 5):
        _errar("198.51.100.4", 5)
        assert _entrar("203.0.113.9").status_code == 429

        senha.redefinir(token=senha.gerar_token_de_recuperacao(diretor), senha=NOVA)

        assert _entrar("198.51.100.4", NOVA).status_code == 200
        assert _entrar("203.0.113.9", NOVA).status_code == 200


@pytest.mark.django_db
def test_conta_que_nao_existe_e_limitada_do_mesmo_jeito() -> None:
    """A resposta não pode dizer quem existe (RN-025)."""
    with mock.patch.object(sessao, "LIMITE_DA_CONTA", 6):
        _errar("203.0.113.1", 5)
        assert _entrar("203.0.113.1").status_code == 429
        _errar("203.0.113.2", 1)
        assert _entrar("203.0.113.3").status_code == 429
