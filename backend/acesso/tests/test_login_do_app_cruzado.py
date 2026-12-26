"""O login do app que cruza com a troca de senha ou com a desativação não deixa sessão aberta (RF-153)."""

import uuid
from collections.abc import Callable, Iterator
from typing import Any

import pytest
from django.test import override_settings

from acesso.models import SessaoDoAplicativo, Usuario
from acesso.services import senha, sessao_do_aplicativo, usuarios
from acesso.tests.conftest import SENHA, criar_diretor
from acesso.tests.fakes import VerificadorGoogleFalso
from tests.apoio import criar_admin
from tests.concorrencia import SUCESSO, cruzar

pytestmark = pytest.mark.django_db(transaction=True)

SENHA_NOVA = "outra-bateria-grampo"


@pytest.fixture(autouse=True)
def _google_falso() -> Iterator[None]:
    VerificadorGoogleFalso.identidades.clear()
    with override_settings(GOOGLE_VERIFIER="acesso.tests.fakes.VerificadorGoogleFalso"):
        yield
    VerificadorGoogleFalso.identidades.clear()


def _com_senha(valor: str = SENHA) -> Any:
    return sessao_do_aplicativo.entrar_com_senha(
        identificador="bia",
        senha=valor,
        origem="198.51.100.4",
        instalacao_id=uuid.uuid4(),
        plataforma="ANDROID",
        modelo="Pixel 8",
    )


def _com_google() -> Any:
    return sessao_do_aplicativo.entrar_com_google(
        credencial="cred-bia", instalacao_id=uuid.uuid4(), plataforma="ANDROID", modelo="Pixel 8"
    )


def _redefinir(usuario: Usuario) -> Callable[[], None]:
    token = senha.gerar_token_de_recuperacao(usuario)
    return lambda: senha.redefinir(token=token, senha=SENHA_NOVA)


def _abertas() -> int:
    return SessaoDoAplicativo.objects.filter(encerrada_em__isnull=True).count()


def test_a_senha_antiga_nao_abre_sessao_depois_da_redefinicao() -> None:
    diretor = criar_diretor("bia")

    segunda = cruzar(_redefinir(diretor), _com_senha)

    assert segunda == "CREDENCIAIS_INVALIDAS"
    assert _abertas() == 0
    _com_senha(SENHA_NOVA)
    assert _abertas() == 1


@pytest.mark.parametrize("entrar", [_com_senha, _com_google])
def test_o_usuario_desativado_no_meio_do_login_nao_entra(entrar: Callable[[], Any]) -> None:
    admin, diretor = criar_admin(), criar_diretor("bia")
    VerificadorGoogleFalso.aceitar("cred-bia", email="bia@exemplo.com")

    segunda = cruzar(lambda: usuarios.desativar(ator=admin, usuario_id=diretor.id), entrar)

    assert segunda == "CREDENCIAIS_INVALIDAS"
    assert _abertas() == 0


def test_o_login_com_google_continua_valendo_depois_da_redefinicao() -> None:
    """A prova é a conta Google, não a senha: trocar a senha no meio não derruba este login."""
    diretor = criar_diretor("bia")
    VerificadorGoogleFalso.aceitar("cred-bia", email="bia@exemplo.com")

    assert cruzar(_redefinir(diretor), _com_google) == SUCESSO
    assert _abertas() == 1
