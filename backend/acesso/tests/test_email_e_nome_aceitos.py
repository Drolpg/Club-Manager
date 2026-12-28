"""O e-mail e o nome que uma conta pode ter: nada que engane quem lê (RF-004, RF-181, RF-182)."""

import unicodedata
from collections.abc import Iterator
from typing import Any
from unittest import mock

import pytest
from django.core import mail
from django.test import override_settings
from rest_framework.test import APIClient

from acesso.models import TrocaDeEmail, Usuario
from acesso.services import usuarios
from acesso.tests.conftest import SENHA, criar_diretor
from acesso.tests.fakes import VerificadorGoogleFalso
from kernel.errors import BusinessError

pytestmark = pytest.mark.django_db

ACESSO = "/api/v1/acesso/"
CONVITES = f"{ACESSO}convites/"
# O primeiro "a" de "gmаil" é o cirílico, igual ao latino na tela.
PARECIDO = "bia@gm\u0430il.com"
RECUSADOS = [
    PARECIDO,
    "bia@xn--gmil-63d.com",
    "bia@mail.XN--gmil-63d.com",
    "bia@clube.xn--p1ai",
    "b\u00eda@exemplo.com",
    "bia@s\u00e3opaulo.com.br",
]
COMPOSTO = "Beatriz N\u00f3brega"
DECOMPOSTO = unicodedata.normalize("NFD", COMPOSTO)


@pytest.fixture(autouse=True)
def _na_hora_e_com_google_falso() -> Iterator[None]:
    VerificadorGoogleFalso.identidades.clear()
    with (
        override_settings(GOOGLE_VERIFIER="acesso.tests.fakes.VerificadorGoogleFalso"),
        mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()),
    ):
        yield
    VerificadorGoogleFalso.identidades.clear()


def _cadastrar(client_admin: APIClient, **extra: str) -> Any:
    convite = client_admin.post(CONVITES).json()["link"].rsplit("/", 1)[1]
    dados = {
        "token": convite,
        "nome": "Caio Convidado",
        "nome_de_usuario": "caio",
        "email": "caio@exemplo.com",
        "senha": SENHA,
    }
    return APIClient().post(f"{ACESSO}cadastros/", {**dados, **extra})


def _corrigir(client_admin: APIClient, usuario: Usuario, nome: str) -> Any:
    return client_admin.post(f"{ACESSO}usuarios/{usuario.id}/nome/", {"nome": nome})


def _motivos(resposta: Any, campo: str) -> str:
    assert (resposta.status_code, resposta.json()["error"]["code"]) == (400, "VALIDATION_ERROR")
    return str(resposta.json()["error"]["details"][campo])


# E-mail.


@pytest.mark.parametrize("email", RECUSADOS)
def test_o_cadastro_recusa_o_email_que_se_parece_com_outro(client_admin: APIClient, email: str) -> None:
    assert "sem acento" in _motivos(_cadastrar(client_admin, email=email), "email")
    assert not Usuario.objects.filter(nome_de_usuario="caio").exists()


@pytest.mark.parametrize("email", RECUSADOS)
def test_a_troca_recusa_o_email_que_se_parece_com_outro(
    client_admin: APIClient, diretor: Usuario, email: str
) -> None:
    mail.outbox.clear()

    resposta = client_admin.post(f"{ACESSO}usuarios/{diretor.id}/trocar-email/", {"email": email})

    assert "sem acento" in _motivos(resposta, "email")
    assert not TrocaDeEmail.objects.exists()
    assert mail.outbox == []


def test_o_cadastro_pelo_google_tambem_recusa(client_admin: APIClient) -> None:
    VerificadorGoogleFalso.aceitar("cred", email=PARECIDO)
    convite = client_admin.post(CONVITES).json()["link"].rsplit("/", 1)[1]

    resposta = APIClient().post(
        f"{ACESSO}cadastros/google/",
        {
            "token": convite,
            "credencial": "cred",
            "nome": "Caio",
            "nome_de_usuario": "caio",
            "senha": SENHA,
        },
    )

    assert "sem acento" in _motivos(resposta, "email")


@pytest.mark.parametrize("email", ["bia+clube@exemplo.com", "axn--b@exemplo.com", "bia@axn--b.com"])
def test_o_email_comum_continua_aceito(client_admin: APIClient, email: str) -> None:
    assert _cadastrar(client_admin, email=email).status_code == 201


def test_quem_ja_tem_um_email_assim_entra_e_recupera_a_senha(client: APIClient) -> None:
    bia = criar_diretor("bia")
    Usuario.objects.filter(pk=bia.pk).update(email=PARECIDO)
    mail.outbox.clear()

    entrada = client.post(f"{ACESSO}sessao/", {"identificador": PARECIDO, "senha": SENHA})
    recuperacao = APIClient().post(f"{ACESSO}senhas/recuperar/", {"email": PARECIDO})

    assert (entrada.status_code, recuperacao.status_code) == (200, 204)
    assert [m.to for m in mail.outbox] == [[PARECIDO]]


# Nome.


def test_o_nome_e_gravado_com_o_acento_junto_da_letra(client_admin: APIClient, diretor: Usuario) -> None:
    assert _cadastrar(client_admin, nome=DECOMPOSTO).status_code == 201
    assert _corrigir(client_admin, diretor, DECOMPOSTO).json()["nome"] == COMPOSTO

    assert list(
        Usuario.objects.filter(nome=COMPOSTO)
        .values_list("nome_de_usuario", flat=True)
        .order_by("nome_de_usuario")
    ) == ["bia", "caio"]


INVISIVEIS = {
    "espaço de largura zero": "Bia\u200b Souza",
    "inverte a direção": "Bia \u202eazuoS",
    "controle": "Bia\x1b[2J Souza",
    "quebra de linha": "Bia\nSouza",
    "separador de linha": "Bia\u2028Souza",
    "hífen invisível": "Bia\u00ad Souza",
    "espaço que não quebra": "Bia\u00a0Souza",
    "letra em branco": "Bia\u3164",
    "seletor de variação": "Bia\ufe0f Souza",
    "marca de junção": "Bia\u034f Souza",
    "só o invisível": "\u200b",
}


@pytest.mark.parametrize("nome", INVISIVEIS.values(), ids=INVISIVEIS)
def test_o_caractere_que_nao_se_ve_e_recusado(client_admin: APIClient, diretor: Usuario, nome: str) -> None:
    mail.outbox.clear()

    assert "não aparecem" in _motivos(_corrigir(client_admin, diretor, nome), "nome")
    assert "não aparecem" in _motivos(_cadastrar(client_admin, nome=nome), "nome")

    diretor.refresh_from_db()
    assert (diretor.nome, mail.outbox) == ("Diretor bia", [])


@pytest.mark.parametrize("nome", ["José D'Ávila (Zé)", "Ana-Maria Müller", "Ñandú Çelik", "李小龍", "Нина"])
def test_o_nome_comum_continua_aceito(client_admin: APIClient, diretor: Usuario, nome: str) -> None:
    assert _corrigir(client_admin, diretor, nome).json()["nome"] == nome


def test_o_nome_que_cresce_ao_juntar_os_acentos_nao_passa_do_limite(
    client_admin: APIClient, diretor: Usuario
) -> None:
    """Há letras que a forma única escreve com dois caracteres: 120 delas não cabem no banco."""
    longo = "\u0958" * 120

    assert "120" in _motivos(_corrigir(client_admin, diretor, longo), "nome")
    assert "120" in _motivos(_cadastrar(client_admin, nome=longo), "nome")


def test_o_mesmo_nome_escrito_de_outro_jeito_nao_muda_nada(client_admin: APIClient, diretor: Usuario) -> None:
    _corrigir(client_admin, diretor, COMPOSTO)
    mail.outbox.clear()

    assert _corrigir(client_admin, diretor, DECOMPOSTO).status_code == 200

    assert mail.outbox == []


def test_a_conta_criada_no_servidor_segue_a_mesma_regra() -> None:
    with pytest.raises(BusinessError) as recusa:
        usuarios.criar_admin(
            nome="Bia\u200b", nome_de_usuario="bia", email=PARECIDO, telefone="", senha=SENHA
        )

    assert set(recusa.value.details) == {"nome", "email"}
