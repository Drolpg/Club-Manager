"""Telefone opcional no cadastro e no perfil (RF-004, RF-143, RF-156), no site e no aplicativo.

Sem número, o que fica gravado é o texto vazio, nunca nulo. Número preenchido segue de 8 a 15 dígitos.
"""

import uuid
from collections.abc import Iterator
from typing import Any
from unittest import mock

import pytest
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APIClient

from acesso.models import Convite, Usuario
from acesso.services import usuarios
from acesso.tests.conftest import SENHA
from acesso.tests.fakes import VerificadorGoogleFalso
from auditoria import public as auditoria

pytestmark = pytest.mark.django_db

ACESSO = "/api/v1/acesso/"
TELEFONE = f"{ACESSO}telefone/"
NUMERO = "11988887777"

ROTAS_DE_CADASTRO = ["cadastros/", "cadastros/google/", "app/cadastros/", "app/cadastros/google/"]
VAZIOS: list[dict[str, Any]] = [{}, {"telefone": ""}, {"telefone": "   "}]


@pytest.fixture(autouse=True)
def _google_falso_e_commit() -> Iterator[None]:
    VerificadorGoogleFalso.identidades.clear()
    VerificadorGoogleFalso.aceitar("cred-caio", email="caio@exemplo.com")
    with (
        override_settings(GOOGLE_VERIFIER="acesso.tests.fakes.VerificadorGoogleFalso"),
        mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()),
    ):
        yield
    VerificadorGoogleFalso.identidades.clear()


@pytest.fixture
def convite(client_admin: APIClient) -> str:
    link: str = client_admin.post(f"{ACESSO}convites/").json()["link"]
    return link.rsplit("/", 1)[1]


def _cadastrar(rota: str, convite: str, telefone: dict[str, Any]) -> Any:
    corpo: dict[str, Any] = {
        "token": convite,
        "nome": "Caio Convidado",
        "nome_de_usuario": "caio",
        "senha": SENHA,
        **telefone,
    }
    if "google" in rota:
        corpo["credencial"] = "cred-caio"
    else:
        corpo["email"] = "caio@exemplo.com"
    if rota == "app/cadastros/google/":
        corpo["aparelho"] = {
            "instalacao_id": str(uuid.uuid4()),
            "plataforma": "ANDROID",
            "modelo": "Pixel 8",
        }
    return APIClient().post(ACESSO + rota, corpo, format="json")


@pytest.mark.parametrize("rota", ROTAS_DE_CADASTRO)
@pytest.mark.parametrize("telefone", VAZIOS)
def test_cadastro_sem_telefone_cria_a_conta(convite: str, rota: str, telefone: dict[str, Any]) -> None:
    resposta = _cadastrar(rota, convite, telefone)

    assert resposta.status_code == 201, resposta.content
    assert Usuario.objects.get(nome_de_usuario="caio").telefone == ""


@pytest.mark.parametrize("rota", ROTAS_DE_CADASTRO)
def test_o_aplicativo_instalado_que_manda_o_numero_continua_cadastrando(convite: str, rota: str) -> None:
    resposta = _cadastrar(rota, convite, {"telefone": "(11) 97777-6666"})

    assert resposta.status_code == 201, resposta.content
    assert Usuario.objects.get(nome_de_usuario="caio").telefone == "11977776666"


@pytest.mark.parametrize("rota", ROTAS_DE_CADASTRO)
@pytest.mark.parametrize("telefone", ["123", "1" * 16, "letras", "--", None])
def test_cadastro_com_numero_invalido_e_recusado_no_campo(
    convite: str, rota: str, telefone: str | None
) -> None:
    resposta = _cadastrar(rota, convite, {"telefone": telefone})

    assert resposta.status_code == 400
    erro = resposta.json()["error"]
    assert erro["code"] == "VALIDATION_ERROR"
    assert list(erro["details"]) == ["telefone"]
    assert not Usuario.objects.filter(nome_de_usuario="caio").exists()
    assert Convite.objects.get().usado_por is None


@pytest.mark.parametrize("telefone", ["", "   "])
def test_quem_ja_informou_pode_apagar_o_telefone(
    client_diretor: APIClient, diretor: Usuario, telefone: str
) -> None:
    resposta = client_diretor.post(TELEFONE, {"telefone": telefone}, format="json")

    assert resposta.status_code == 200
    assert resposta.json() == {"telefone": ""}
    diretor.refresh_from_db()
    assert diretor.telefone == ""


def test_apagar_o_telefone_audita_uma_vez_e_sem_o_numero(diretor: Usuario) -> None:
    usuarios.alterar_telefone(ator=diretor, telefone="")
    usuarios.alterar_telefone(ator=diretor, telefone="")

    registros = [
        r for r in auditoria.historico_do_item("usuario", diretor.id) if r.acao == "TELEFONE_ALTERADO"
    ]
    assert len(registros) == 1
    assert registros[0].dados == {}
    assert NUMERO not in str(registros[0])


@pytest.mark.parametrize("telefone", ["--", "()", None])
def test_so_separadores_ou_nulo_nao_apagam_o_telefone(
    client_diretor: APIClient, diretor: Usuario, telefone: str | None
) -> None:
    resposta = client_diretor.post(TELEFONE, {"telefone": telefone}, format="json")

    assert resposta.status_code == 400
    assert "telefone" in resposta.json()["error"]["details"]
    diretor.refresh_from_db()
    assert diretor.telefone == NUMERO


def test_o_perfil_sem_telefone_devolve_texto_vazio(client_diretor: APIClient, diretor: Usuario) -> None:
    usuarios.alterar_telefone(ator=diretor, telefone="")

    resposta = client_diretor.get("/api/v1/relatorios/perfil/")

    assert resposta.status_code == 200
    assert resposta.json()["dados"]["telefone"] == ""


def test_o_modelo_aceita_telefone_vazio(diretor: Usuario) -> None:
    diretor.telefone = ""

    diretor.full_clean()


def test_o_primeiro_admin_pode_ficar_sem_telefone() -> None:
    with (
        mock.patch(
            "builtins.input", side_effect=["Ana Admin", "ana.admin", "ana@exemplo.com", ""]
        ) as digitar,
        mock.patch("getpass.getpass", side_effect=[SENHA, SENHA]),
    ):
        call_command("criar_admin")

    assert Usuario.objects.get().telefone == ""
    assert digitar.call_args_list[-1].args == ("Telefone (opcional): ",)
