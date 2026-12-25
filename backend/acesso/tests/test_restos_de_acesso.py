"""O que sobrava de acesso depois de desativar a pessoa, ou de ela provar pelo Google que o e-mail é dela."""

import pytest
from django.contrib.sessions.models import Session
from django.core import mail
from django.test import override_settings
from rest_framework.test import APIClient

from acesso.models import Situacao, Usuario
from acesso.tests.conftest import SENHA, criar_diretor, entrar
from acesso.tests.fakes import VerificadorGoogleFalso

pytestmark = pytest.mark.django_db

SESSAO = "/api/v1/acesso/sessao/"
USUARIOS = "/api/v1/acesso/usuarios/"


def _logado(client: APIClient) -> bool:
    return client.get(SESSAO).json()["usuario"] is not None


def test_a_sessao_do_site_de_antes_da_desativacao_nao_volta_com_a_reativacao(
    client_admin: APIClient, admin: Usuario, diretor: Usuario
) -> None:
    perdido, outro_navegador, do_admin = APIClient(), APIClient(), APIClient()
    entrar(perdido, "bia")
    entrar(outro_navegador, "bia")
    entrar(do_admin, "ana.admin")

    assert client_admin.post(f"{USUARIOS}{diretor.id}/desativar/").status_code == 200
    assert client_admin.post(f"{USUARIOS}{diretor.id}/reativar/").status_code == 200

    assert not _logado(perdido)
    assert not _logado(outro_navegador)
    assert _logado(do_admin)
    entrar(perdido, "bia")
    assert _logado(perdido)


def test_desativar_apaga_so_as_sessoes_da_pessoa(
    client_admin: APIClient, admin: Usuario, diretor: Usuario
) -> None:
    dela, do_admin = APIClient(), APIClient()
    entrar(dela, "bia")
    entrar(do_admin, "ana.admin")
    antes = Session.objects.count()

    client_admin.post(f"{USUARIOS}{diretor.id}/desativar/")

    assert Session.objects.count() == antes - 1


def test_a_senha_de_quem_cadastrou_o_email_de_outro_nao_vale_depois_do_google() -> None:
    """Quem cadastrou não provou ser o dono do e-mail. O dono entra pelo Google e cria a senha pelo e-mail."""
    pendente = criar_diretor("caio", Situacao.AGUARDANDO_VERIFICACAO)
    VerificadorGoogleFalso.aceitar("cred-caio", email="caio@exemplo.com")

    with override_settings(GOOGLE_VERIFIER="acesso.tests.fakes.VerificadorGoogleFalso"):
        dono = APIClient().post(f"{SESSAO}google/", {"credencial": "cred-caio"})
        de_novo = APIClient().post(f"{SESSAO}google/", {"credencial": "cred-caio"})

    assert (dono.status_code, de_novo.status_code) == (200, 200)
    com_a_senha = APIClient().post(SESSAO, {"identificador": "caio", "senha": SENHA})
    assert com_a_senha.status_code == 401
    assert not Usuario.objects.get(pk=pendente.pk).has_usable_password()


def test_quem_ficou_sem_senha_cria_uma_pelo_esqueci_a_senha() -> None:
    usuario = criar_diretor("caio")
    usuario.set_unusable_password()
    usuario.save(update_fields=["password"])
    mail.outbox.clear()

    APIClient().post("/api/v1/acesso/senhas/recuperar/", {"email": usuario.email})

    assert [m.to for m in mail.outbox] == [[usuario.email]]


def test_a_conta_ativa_continua_com_a_senha_depois_de_entrar_pelo_google(diretor: Usuario) -> None:
    VerificadorGoogleFalso.aceitar("cred-bia", email="bia@exemplo.com")

    with override_settings(GOOGLE_VERIFIER="acesso.tests.fakes.VerificadorGoogleFalso"):
        APIClient().post(f"{SESSAO}google/", {"credencial": "cred-bia"})

    entrar(APIClient(), "bia")
