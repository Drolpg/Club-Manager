"""Entrar no app com senha e com o Google: as mesmas regras do site e o token de acesso (CA-01 a CA-06)."""

import json
import logging
import uuid
from collections.abc import Iterator
from typing import Any
from unittest import mock

import pytest
from django.test import override_settings
from rest_framework.test import APIClient

from acesso.domain import token_de_acesso
from acesso.models import SessaoDoAplicativo, Situacao, Usuario
from acesso.tests.conftest import SENHA, criar_diretor
from acesso.tests.fakes import VerificadorGoogleFalso
from auditoria import public as auditoria

pytestmark = pytest.mark.django_db

LOGIN_DO_APP = "/api/v1/acesso/app/sessao/"
GOOGLE_DO_APP = "/api/v1/acesso/app/sessao/google/"
LOGIN_DO_SITE = "/api/v1/acesso/sessao/"
GOOGLE_DO_SITE = "/api/v1/acesso/sessao/google/"
SENHA_ERRADA = "senha-errada-123"


def _aparelho(**extra: Any) -> dict[str, Any]:
    aparelho = {"instalacao_id": str(uuid.uuid4()), "plataforma": "ANDROID", "modelo": "Pixel 8"}
    aparelho.update(extra)
    return aparelho


def _pelo_app(identificador: str, senha: str = SENHA, **aparelho: Any) -> Any:
    corpo = {"identificador": identificador, "senha": senha, "aparelho": _aparelho(**aparelho)}
    return APIClient().post(LOGIN_DO_APP, corpo)


def _pelo_site(identificador: str, senha: str = SENHA) -> Any:
    return APIClient().post(LOGIN_DO_SITE, {"identificador": identificador, "senha": senha})


@pytest.fixture(autouse=True)
def _google_falso() -> Iterator[None]:
    VerificadorGoogleFalso.identidades.clear()
    with (
        override_settings(GOOGLE_VERIFIER="acesso.tests.fakes.VerificadorGoogleFalso"),
        mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()),
    ):
        yield
    VerificadorGoogleFalso.identidades.clear()


# Com senha.


@pytest.mark.parametrize("identificador", ["bia", "BIA", " Bia ", "bia@exemplo.com", "BIA@Exemplo.COM"])
def test_ca01_entra_e_recebe_o_token_uma_vez_com_os_dados_do_login_do_site(
    diretor: Usuario, identificador: str
) -> None:
    resposta = _pelo_app(identificador)

    assert resposta.status_code == 200
    corpo = resposta.json()
    assert set(corpo) == {"token_de_acesso", "sessao", "usuario"}
    assert corpo["usuario"] == _pelo_site(identificador).json()["usuario"]
    token = corpo["token_de_acesso"]
    assert token_de_acesso.formato_valido(token)
    sessao = SessaoDoAplicativo.objects.get(usuario=diretor)
    assert sessao.token_hash == token_de_acesso.hash_do_token(token)
    assert corpo["sessao"]["id"] == str(sessao.id)
    assert corpo["sessao"]["atual"] is True
    assert resposta["Cache-Control"] == "no-store"


def test_ca01_a_sessao_guarda_o_aparelho_informado(diretor: Usuario) -> None:
    instalacao = uuid.uuid4()

    _pelo_app("bia", instalacao_id=str(instalacao), plataforma="IOS", modelo="  iPhone 15  ")

    sessao = SessaoDoAplicativo.objects.get(usuario=diretor)
    assert (sessao.instalacao_id, sessao.plataforma, sessao.modelo, sessao.modo) == (
        instalacao,
        "IOS",
        "iPhone 15",
        "SENHA",
    )


def test_ca02_conta_inexistente_senha_errada_e_conta_inativa_respondem_igual_ao_site(
    diretor: Usuario,
) -> None:
    criar_diretor("inativo", Situacao.INATIVO)
    casos = [("ninguem", SENHA), ("bia", SENHA_ERRADA), ("inativo", SENHA)]

    pelo_app = [_pelo_app(identificador, senha) for identificador, senha in casos]
    pelo_site = [_pelo_site(identificador, senha) for identificador, senha in casos]

    assert {r.status_code for r in pelo_app} == {401}
    assert len({r.content for r in pelo_app}) == 1
    assert pelo_app[0].json() == pelo_site[0].json()
    assert not SessaoDoAplicativo.objects.exists()


def test_ca02_conta_aguardando_verificacao_responde_como_o_site(db: None) -> None:
    criar_diretor("pendente", Situacao.AGUARDANDO_VERIFICACAO)

    resposta = _pelo_app("pendente")

    assert resposta.status_code == 403
    assert resposta.json() == _pelo_site("pendente").json()
    assert not SessaoDoAplicativo.objects.exists()


def test_ca03_as_tentativas_pelo_site_e_pelo_app_contam_juntas(diretor: Usuario) -> None:
    for vez in range(5):
        (_pelo_app if vez % 2 else _pelo_site)("bia", SENHA_ERRADA)

    resposta = _pelo_app("bia")

    assert resposta.status_code == 429
    assert resposta.json()["error"]["code"] == "MUITAS_TENTATIVAS"
    assert not SessaoDoAplicativo.objects.exists()


def test_ca03_o_limite_por_ip_soma_as_rotas_abertas_do_site_e_do_app(db: None) -> None:
    cliente = APIClient(REMOTE_ADDR="10.9.8.7")
    corpo_app = {"identificador": "x", "senha": "y", "aparelho": _aparelho()}
    for vez in range(20):
        if vez % 2:
            cliente.post(LOGIN_DO_APP, corpo_app)
        else:
            cliente.post(LOGIN_DO_SITE, {"identificador": f"x{vez}", "senha": "y"})

    resposta = cliente.post(LOGIN_DO_APP, corpo_app)

    assert resposta.status_code == 429


@pytest.mark.parametrize(
    ("aparelho", "campo"),
    [
        ({"instalacao_id": "nao-e-uuid"}, "instalacao_id"),
        ({"plataforma": "WINDOWS"}, "plataforma"),
        ({"modelo": ""}, "modelo"),
        ({"modelo": "   "}, "modelo"),
        ({"modelo": "x" * 81}, "modelo"),
        ({"modelo": "Pixel\n8"}, "modelo"),
    ],
)
def test_ca04_aparelho_invalido_e_recusado_com_o_campo_apontado(
    diretor: Usuario, aparelho: dict[str, str], campo: str
) -> None:
    resposta = _pelo_app("bia", **aparelho)

    assert resposta.status_code == 400
    corpo = resposta.json()["error"]
    assert corpo["code"] == "VALIDATION_ERROR"
    assert campo in corpo["details"]["aparelho"]
    assert not SessaoDoAplicativo.objects.exists()


def test_ca04_sem_o_aparelho_o_login_e_recusado(diretor: Usuario) -> None:
    resposta = APIClient().post(LOGIN_DO_APP, {"identificador": "bia", "senha": SENHA})

    assert resposta.status_code == 400
    assert "aparelho" in resposta.json()["error"]["details"]


# Com o Google.


def _google_pelo_app(credencial: str) -> Any:
    return APIClient().post(GOOGLE_DO_APP, {"credencial": credencial, "aparelho": _aparelho()})


def test_ca05_conta_ativa_entra_pelo_google_no_app(diretor: Usuario) -> None:
    VerificadorGoogleFalso.aceitar("cred-bia", email="bia@exemplo.com")

    resposta = _google_pelo_app("cred-bia")

    assert resposta.status_code == 200
    sessao = SessaoDoAplicativo.objects.get(usuario=diretor)
    assert sessao.modo == "GOOGLE"
    assert sessao.token_hash == token_de_acesso.hash_do_token(resposta.json()["token_de_acesso"])


def test_ca05_conta_aguardando_verificacao_fica_ativa_e_entra(db: None) -> None:
    pendente = criar_diretor("pendente", Situacao.AGUARDANDO_VERIFICACAO)
    VerificadorGoogleFalso.aceitar("cred-pendente", email="pendente@exemplo.com")

    resposta = _google_pelo_app("cred-pendente")

    assert resposta.status_code == 200
    pendente.refresh_from_db()
    assert pendente.situacao == Situacao.ATIVO


@pytest.mark.parametrize(
    ("preparar", "credencial"),
    [
        (lambda: VerificadorGoogleFalso.aceitar("cred-ninguem", email="ninguem@exemplo.com"), "cred-ninguem"),
        (
            lambda: (
                criar_diretor("inativo", Situacao.INATIVO),
                VerificadorGoogleFalso.aceitar("cred-inativo", email="inativo@exemplo.com"),
            ),
            "cred-inativo",
        ),
        (lambda: None, "cred-recusada"),
        (
            lambda: (
                criar_diretor("outro"),
                VerificadorGoogleFalso.aceitar("cred-1", email="outro@exemplo.com", sub="sub-1"),
                VerificadorGoogleFalso.aceitar("cred-2", email="outro@exemplo.com", sub="sub-2"),
                APIClient().post(GOOGLE_DO_SITE, {"credencial": "cred-1"}),
            ),
            "cred-2",
        ),
    ],
    ids=["sem-conta", "inativa", "recusada", "outra-conta-google"],
)
def test_ca05_falhas_do_google_respondem_igual_ao_site_e_nao_abrem_sessao(
    db: None, preparar: Any, credencial: str
) -> None:
    preparar()

    pelo_app = _google_pelo_app(credencial)
    pelo_site = APIClient().post(GOOGLE_DO_SITE, {"credencial": credencial})

    assert pelo_app.status_code in {401, 403}
    assert pelo_app.status_code == pelo_site.status_code
    assert pelo_app.json() == pelo_site.json()
    assert not SessaoDoAplicativo.objects.exists()


def test_ca06_o_app_usa_o_mesmo_verificador_do_google_do_site(diretor: Usuario) -> None:
    # Credencial que o verificador não aceita (por exemplo, emitida para outro público) é recusada. A
    # conferência do público em si é a do adaptador real, coberta em `test_google.py`.
    resposta = _google_pelo_app("credencial-de-outro-publico")

    assert resposta.status_code == 401
    assert resposta.json()["error"]["code"] == "GOOGLE_INVALIDO"


# Segredo, auditoria e quem pode entrar.


def test_ca29_a_abertura_e_auditada_e_o_token_nao_aparece_em_log_nem_em_erro(
    diretor: Usuario, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG)

    resposta = _pelo_app("bia")
    token = resposta.json()["token_de_acesso"]
    sessao = SessaoDoAplicativo.objects.get(usuario=diretor)
    erro = APIClient().post(LOGIN_DO_APP, {"identificador": "bia", "senha": token, "aparelho": _aparelho()})

    registros = list(auditoria.historico_do_item("usuario", diretor.id))
    assert [r.acao for r in registros] == ["SESSAO_DO_APLICATIVO_ABERTA"]
    texto_auditado = json.dumps([r.dados for r in registros])
    for segredo in (token, sessao.token_hash):
        assert segredo not in texto_auditado
        assert segredo not in caplog.text
        assert segredo not in erro.content.decode()


def test_ca30_cada_login_recebe_um_token_diferente(diretor: Usuario) -> None:
    primeiro = _pelo_app("bia").json()["token_de_acesso"]
    segundo = _pelo_app("bia").json()["token_de_acesso"]

    assert primeiro != segundo
    assert SessaoDoAplicativo.objects.filter(usuario=diretor, encerrada_em__isnull=True).count() == 2


def test_ca32_diretor_sem_cargo_nem_papel_de_admin_entra_pelo_app(diretor: Usuario) -> None:
    assert not diretor.admin

    resposta = _pelo_app("bia")

    assert resposta.status_code == 200
    assert resposta.json()["usuario"]["tem_cargo"] is False
