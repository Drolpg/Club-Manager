"""Rotas abertas do app sob `acesso/app/`: sem cookie e sem CSRF, com as regras do site.

CA-12 a CA-15 e CA-25 a CA-28, e a sessão atual só com token (B1 da revisão técnica).
"""

import itertools
import uuid
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from typing import Any
from unittest import mock

import pytest
from django.conf import settings
from django.contrib.sessions.models import Session
from django.core import mail
from django.test import override_settings
from django.urls import URLPattern, URLResolver, get_resolver, resolve
from rest_framework.test import APIClient, APIRequestFactory

from acesso.domain import token_de_acesso
from acesso.http.autenticacao import AutenticacaoPorToken
from acesso.http.middleware import PREFIXO_DAS_ROTAS_DO_APP
from acesso.http.views_do_app import SessaoDoAppView
from acesso.models import Convite, MotivoDoEncerramento, SessaoDoAplicativo, Situacao, Usuario
from acesso.public import CadastroConcluido
from acesso.services.senha import gerar_token_de_recuperacao
from acesso.services.tokens import gerar_token_de_verificacao
from acesso.tests.conftest import SENHA, criar_diretor
from acesso.tests.fakes import VerificadorGoogleFalso
from kernel import events
from tests import apoio

pytestmark = pytest.mark.django_db

APP = "/api/v1/acesso/app/"
CONVITES = "/api/v1/acesso/convites/"
_ips = (f"10.{a}.{b}.1" for a, b in itertools.product(range(1, 250), range(1, 250)))


def _ip() -> str:
    # Um IP por requisição: o teste não esbarra no limite de 20 por minuto das rotas abertas.
    return next(_ips)


def _aparelho() -> dict[str, str]:
    return {"instalacao_id": str(uuid.uuid4()), "plataforma": "ANDROID", "modelo": "Pixel 8"}


@pytest.fixture(autouse=True)
def _google_falso_e_commit(request: pytest.FixtureRequest) -> Iterator[None]:
    VerificadorGoogleFalso.identidades.clear()
    with override_settings(GOOGLE_VERIFIER="acesso.tests.fakes.VerificadorGoogleFalso"):
        if request.node.get_closest_marker("sem_atalho_de_commit"):
            yield
        else:
            with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
                yield
    VerificadorGoogleFalso.identidades.clear()


@pytest.fixture
def convite(client_admin: APIClient) -> str:
    link: str = client_admin.post(CONVITES).json()["link"]
    return link.rsplit("/", 1)[1]


def _cadastro(convite: str, **extra: str) -> dict[str, str]:
    dados = {
        "token": convite,
        "nome": "Caio Convidado",
        "nome_de_usuario": "caio",
        "telefone": "11977776666",
        "email": "caio@exemplo.com",
        "senha": SENHA,
    }
    dados.update(extra)
    return dados


def _cadastro_google(convite: str, credencial: str = "cred-caio") -> dict[str, Any]:
    dados: dict[str, Any] = _cadastro(convite)
    del dados["email"]
    dados.update({"credencial": credencial, "aparelho": _aparelho()})
    return dados


# Cada rota de `acesso/app/` precisa de um caso de sucesso e um de erro. A lista vem do resolver: uma rota
# nova sem caso faz o teste falhar.


def _rotas(padroes: list[URLPattern | URLResolver], prefixo: str = "/") -> Iterator[str]:
    for padrao in padroes:
        caminho = prefixo + str(padrao.pattern)
        if isinstance(padrao, URLResolver):
            yield from _rotas(padrao.url_patterns, caminho)
        else:
            yield caminho


def _rotas_do_app() -> set[str]:
    return {rota for rota in _rotas(get_resolver().url_patterns) if rota.startswith(APP)}


@dataclass(frozen=True)
class Caso:
    rota: str
    sucesso: Callable[[APIClient, dict[str, Any]], Any]
    erro: Callable[[APIClient, dict[str, Any]], Any]


def _post(caminho: str, corpo: Callable[[dict[str, Any]], dict[str, Any]]) -> Any:
    return lambda cliente, ctx: cliente.post(APP + caminho, corpo(ctx), REMOTE_ADDR=_ip())


CASOS = [
    Caso(
        "sessao/",
        _post("sessao/", lambda ctx: {"identificador": "bia", "senha": SENHA, "aparelho": _aparelho()}),
        _post(
            "sessao/", lambda ctx: {"identificador": "bia", "senha": "errada-123", "aparelho": _aparelho()}
        ),
    ),
    Caso(
        "sessao/google/",
        _post("sessao/google/", lambda ctx: {"credencial": "cred-bia", "aparelho": _aparelho()}),
        _post("sessao/google/", lambda ctx: {"credencial": "cred-recusada", "aparelho": _aparelho()}),
    ),
    Caso(
        "convites/consultar/",
        _post("convites/consultar/", lambda ctx: {"token": ctx["convite"]}),
        _post("convites/consultar/", lambda ctx: {"token": "nao-existe"}),
    ),
    Caso(
        "cadastros/",
        _post("cadastros/", lambda ctx: _cadastro(ctx["convite"])),
        _post("cadastros/", lambda ctx: _cadastro("nao-existe")),
    ),
    Caso(
        "cadastros/google/",
        _post("cadastros/google/", lambda ctx: _cadastro_google(ctx["convite"])),
        _post("cadastros/google/", lambda ctx: _cadastro_google("nao-existe")),
    ),
    Caso(
        "verificacoes/",
        _post("verificacoes/", lambda ctx: {"token": ctx["verificacao"]}),
        _post("verificacoes/", lambda ctx: {"token": "adulterado"}),
    ),
    Caso(
        "verificacoes/reenviar/",
        _post("verificacoes/reenviar/", lambda ctx: {"identificador": "pendente"}),
        _post("verificacoes/reenviar/", lambda ctx: {}),
    ),
    Caso(
        "senhas/recuperar/",
        _post("senhas/recuperar/", lambda ctx: {"email": "bia@exemplo.com"}),
        _post("senhas/recuperar/", lambda ctx: {}),
    ),
    Caso(
        "senhas/redefinir/",
        _post(
            "senhas/redefinir/", lambda ctx: {"token": ctx["recuperacao"], "senha": "outra-frase-comprida"}
        ),
        _post("senhas/redefinir/", lambda ctx: {"token": "adulterado", "senha": "outra-frase-comprida"}),
    ),
]


@pytest.fixture
def contexto(diretor: Usuario, convite: str) -> dict[str, Any]:
    pendente = criar_diretor("pendente", Situacao.AGUARDANDO_VERIFICACAO)
    VerificadorGoogleFalso.aceitar("cred-bia", email="bia@exemplo.com")
    VerificadorGoogleFalso.aceitar("cred-caio", email="caio.google@exemplo.com")
    return {
        "convite": convite,
        "verificacao": gerar_token_de_verificacao(pendente),
        "recuperacao": gerar_token_de_recuperacao(diretor),
    }


def test_toda_rota_do_app_tem_caso_de_sucesso_e_de_erro() -> None:
    assert {APP + caso.rota for caso in CASOS} == _rotas_do_app()


@pytest.mark.parametrize("com_cookie", [False, True], ids=["sem-cookie", "com-cookie-do-site"])
@pytest.mark.parametrize("caso", CASOS, ids=[caso.rota for caso in CASOS])
@pytest.mark.parametrize("lado", ["sucesso", "erro"])
def test_ca12_nenhuma_resposta_das_rotas_do_app_grava_cookie(
    admin: Usuario, contexto: dict[str, Any], caso: Caso, lado: str, com_cookie: bool
) -> None:
    cliente = apoio.cliente_de(admin) if com_cookie else APIClient()
    if com_cookie:
        assert settings.SESSION_COOKIE_NAME in cliente.cookies

    resposta = getattr(caso, lado)(cliente, contexto)

    assert (resposta.status_code < 400) == (lado == "sucesso"), resposta.content
    assert not resposta.cookies, resposta.cookies
    assert "Set-Cookie" not in resposta


def test_ca12_get_e_delete_da_sessao_atual_tambem_nao_gravam_cookie(diretor: Usuario) -> None:
    token = APIClient().post(APP + "sessao/", _login("bia")).json()["token_de_acesso"]
    cliente = apoio.cliente_de(diretor)
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    for resposta in (cliente.get(APP + "sessao/"), cliente.delete(APP + "sessao/")):
        assert resposta.status_code in {200, 204}
        assert not resposta.cookies


def test_ca13_login_e_cadastro_com_google_do_site_continuam_abrindo_sessao_em_cookie(
    diretor: Usuario, convite: str
) -> None:
    VerificadorGoogleFalso.aceitar("cred-bia", email="bia@exemplo.com")
    VerificadorGoogleFalso.aceitar("cred-caio", email="caio.google@exemplo.com")

    login = APIClient().post("/api/v1/acesso/sessao/google/", {"credencial": "cred-bia"})
    dados = _cadastro_google(convite)
    del dados["aparelho"]
    cadastro = APIClient().post("/api/v1/acesso/cadastros/google/", dados)

    assert settings.SESSION_COOKIE_NAME in login.cookies
    assert settings.SESSION_COOKIE_NAME in cadastro.cookies


@pytest.mark.parametrize(
    ("caminho", "corpo"),
    [
        ("sessao/", {"identificador": "bia", "senha": "errada-123", "aparelho": None}),
        ("convites/consultar/", {"token": "nao-existe"}),
        ("verificacoes/reenviar/", {"identificador": "ninguem"}),
        ("senhas/recuperar/", {"email": "ninguem@exemplo.com"}),
    ],
)
def test_ca14_o_cookie_do_site_nao_muda_nada_numa_rota_do_app(
    diretor: Usuario, caminho: str, corpo: dict[str, Any]
) -> None:
    if "aparelho" in corpo:
        corpo = {**corpo, "aparelho": _aparelho()}
    com_cookie = apoio.cliente_de(diretor)
    chave = com_cookie.cookies[settings.SESSION_COOKIE_NAME].value
    validade = Session.objects.get(session_key=chave).expire_date

    sem = APIClient().post(APP + caminho, corpo, REMOTE_ADDR=_ip())
    com = com_cookie.post(APP + caminho, corpo, REMOTE_ADDR=_ip())

    assert (com.status_code, com.content) == (sem.status_code, sem.content)
    assert Session.objects.get(session_key=chave).expire_date == validade
    assert com_cookie.cookies[settings.SESSION_COOKIE_NAME].value == chave


def test_ca14_a_rota_aberta_do_app_aceita_requisicao_sem_cookie_e_sem_csrf(diretor: Usuario) -> None:
    cliente = APIClient(enforce_csrf_checks=True)

    resposta = cliente.post(APP + "sessao/", _login("bia"))

    assert resposta.status_code == 200


# Estrutura: as rotas do app não leem cookie nem token, salvo o GET e o DELETE da sessão atual.


def test_toda_view_do_app_nao_declara_autenticacao() -> None:
    for rota in _rotas_do_app():
        view = resolve(rota.replace("<", "").replace(">", "")).func.view_class  # type: ignore[attr-defined]
        assert view.authentication_classes == (), rota


@pytest.mark.parametrize(
    ("metodo", "esperado"),
    [("post", []), ("get", [AutenticacaoPorToken]), ("delete", [AutenticacaoPorToken])],
)
def test_a_sessao_atual_escolhe_os_autenticadores_pelo_metodo(metodo: str, esperado: list[type]) -> None:
    requisicao = getattr(APIRequestFactory(), metodo)(APP + "sessao/")

    autenticadores = SessaoDoAppView().initialize_request(requisicao).authenticators or []

    assert [type(a) for a in autenticadores] == esperado


def test_o_prefixo_do_middleware_cobre_todas_as_rotas_do_app() -> None:
    assert PREFIXO_DAS_ROTAS_DO_APP == APP
    assert all(rota.startswith(PREFIXO_DAS_ROTAS_DO_APP) for rota in _rotas_do_app())


# A sessão atual: GET e DELETE só com token.


def _login(identificador: str) -> dict[str, Any]:
    return {"identificador": identificador, "senha": SENHA, "aparelho": _aparelho()}


def _token_de(identificador: str) -> str:
    resposta = APIClient().post(APP + "sessao/", _login(identificador), REMOTE_ADDR=_ip())
    assert resposta.status_code == 200, resposta.content
    token: str = resposta.json()["token_de_acesso"]
    return token


def test_get_da_sessao_atual_com_token_devolve_o_usuario_e_a_sessao(diretor: Usuario) -> None:
    token = _token_de("bia")
    cliente = APIClient()
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    resposta = cliente.get(APP + "sessao/")

    assert resposta.status_code == 200
    corpo = resposta.json()
    assert corpo["usuario"]["id"] == str(diretor.id)
    assert corpo["sessao"]["atual"] is True
    assert "token_de_acesso" not in corpo


def test_ca15_delete_com_token_encerra_a_sessao_com_saida(diretor: Usuario) -> None:
    token = _token_de("bia")
    cliente = APIClient()
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    assert cliente.delete(APP + "sessao/").status_code == 204

    sessao = SessaoDoAplicativo.objects.get(usuario=diretor)
    assert sessao.motivo_do_encerramento == MotivoDoEncerramento.SAIDA
    assert cliente.get(APP + "sessao/").status_code == 401


def _cliente_so_com_cookie(usuario: Usuario, *, com_csrf: bool) -> APIClient:
    cliente = apoio.cliente_de(usuario)
    if com_csrf:
        cliente.credentials(HTTP_X_CSRFTOKEN=cliente.cookies[settings.CSRF_COOKIE_NAME].value)
    return cliente


@pytest.mark.parametrize("metodo", ["get", "delete"])
@pytest.mark.parametrize("pedido", ["token-invalido", "cookie-sem-csrf", "cookie-com-csrf", "nada"])
def test_sessao_atual_sem_token_valido_responde_401(diretor: Usuario, metodo: str, pedido: str) -> None:
    if pedido == "token-invalido":
        cliente = APIClient()
        cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {token_de_acesso.gerar()}")
    elif pedido == "nada":
        cliente = APIClient()
    else:
        cliente = _cliente_so_com_cookie(diretor, com_csrf=pedido == "cookie-com-csrf")

    resposta = getattr(cliente, metodo)(APP + "sessao/")

    assert resposta.status_code == 401
    assert resposta.json()["error"]["code"] == "NOT_AUTHENTICATED"


def test_delete_com_cookie_nao_encerra_a_sessao_do_site(diretor: Usuario) -> None:
    cliente = _cliente_so_com_cookie(diretor, com_csrf=True)

    cliente.delete(APP + "sessao/")

    assert cliente.get("/api/v1/acesso/sessao/").json()["usuario"]["id"] == str(diretor.id)


# Convite, cadastro, verificação e recuperação pelo app: as mesmas respostas do site.


def test_ca25_consulta_de_convite_pelo_app_responde_como_o_site(convite: str) -> None:
    assert APIClient().post(APP + "convites/consultar/", {"token": convite}).status_code == 204
    invalido_app = APIClient().post(APP + "convites/consultar/", {"token": "nao-existe"})
    invalido_site = APIClient().post(CONVITES + "consultar/", {"token": "nao-existe"})

    assert invalido_app.status_code == 404
    assert invalido_app.json() == invalido_site.json()


def test_ca26_cadastro_com_senha_pelo_app_fica_aguardando_sem_token(convite: str) -> None:
    mail.outbox.clear()

    resposta = APIClient().post(APP + "cadastros/", _cadastro(convite))

    assert resposta.status_code == 201
    assert resposta.json() == {"situacao": "AGUARDANDO_VERIFICACAO"}
    assert Usuario.objects.get(nome_de_usuario="caio").situacao == Situacao.AGUARDANDO_VERIFICACAO
    assert Convite.objects.get().usado_em is not None
    assert [m.to for m in mail.outbox] == [["caio@exemplo.com"]]
    assert not SessaoDoAplicativo.objects.exists()


def test_ca26_erros_do_cadastro_pelo_app_sao_os_do_site(convite: str, diretor: Usuario) -> None:
    pelo_app = APIClient().post(APP + "cadastros/", _cadastro(convite, email="BIA@exemplo.com"))
    pelo_site = APIClient().post("/api/v1/acesso/cadastros/", _cadastro(convite, email="BIA@exemplo.com"))

    assert pelo_app.status_code == 409
    assert pelo_app.json() == pelo_site.json()


@pytest.mark.sem_atalho_de_commit
def test_ca26_o_email_do_cadastro_pelo_app_so_sai_depois_do_commit(
    convite: str, django_capture_on_commit_callbacks: Any
) -> None:
    mail.outbox.clear()

    with django_capture_on_commit_callbacks(execute=False) as pendentes:
        assert APIClient().post(APP + "cadastros/", _cadastro(convite)).status_code == 201
        assert mail.outbox == []

    for pendente in pendentes:
        pendente()
    assert [m.to for m in mail.outbox] == [["caio@exemplo.com"]]


def test_ca27_cadastro_com_google_pelo_app_abre_a_sessao_do_aplicativo(
    convite: str, tratadores_de_eventos: None
) -> None:
    concluidos: list[CadastroConcluido] = []
    events.subscribe(CadastroConcluido, concluidos.append)
    VerificadorGoogleFalso.aceitar("cred-caio", email="caio.google@exemplo.com")

    resposta = APIClient().post(APP + "cadastros/google/", _cadastro_google(convite))

    assert resposta.status_code == 201
    corpo = resposta.json()
    caio = Usuario.objects.get(nome_de_usuario="caio")
    assert caio.situacao == Situacao.ATIVO
    assert Convite.objects.get().usado_em is not None
    assert [e.usuario_id for e in concluidos] == [caio.id]
    sessao = SessaoDoAplicativo.objects.get(usuario=caio)
    assert sessao.modo == "GOOGLE"
    assert sessao.token_hash == token_de_acesso.hash_do_token(corpo["token_de_acesso"])
    assert corpo["usuario"]["id"] == str(caio.id)


def test_ca27_email_que_ja_tem_conta_responde_como_o_site_sem_sessao(convite: str, diretor: Usuario) -> None:
    VerificadorGoogleFalso.aceitar("cred-bia", email="bia@exemplo.com")

    pelo_app = APIClient().post(APP + "cadastros/google/", _cadastro_google(convite, "cred-bia"))
    dados_site = _cadastro_google(convite, "cred-bia")
    del dados_site["aparelho"]
    pelo_site = APIClient().post("/api/v1/acesso/cadastros/google/", dados_site)

    assert pelo_app.status_code == 409
    assert pelo_app.json() == pelo_site.json()
    assert not SessaoDoAplicativo.objects.exists()


def test_ca28_verificacao_pelo_app_ativa_a_conta_e_o_link_ruim_responde_como_o_site(db: None) -> None:
    pendente = criar_diretor("pendente", Situacao.AGUARDANDO_VERIFICACAO)

    assert (
        APIClient().post(APP + "verificacoes/", {"token": gerar_token_de_verificacao(pendente)}).status_code
        == 204
    )
    pendente.refresh_from_db()
    assert pendente.situacao == Situacao.ATIVO
    ruim_app = APIClient().post(APP + "verificacoes/", {"token": "adulterado"})
    ruim_site = APIClient().post("/api/v1/acesso/verificacoes/", {"token": "adulterado"})
    assert ruim_app.status_code == 400
    assert ruim_app.json() == ruim_site.json()


def test_ca28_reenvio_e_recuperacao_respondem_igual_exista_a_conta_ou_nao(diretor: Usuario) -> None:
    criar_diretor("pendente", Situacao.AGUARDANDO_VERIFICACAO)
    respostas = [
        APIClient().post(APP + "verificacoes/reenviar/", {"identificador": "pendente"}),
        APIClient().post(APP + "verificacoes/reenviar/", {"identificador": "ninguem"}),
        APIClient().post(APP + "senhas/recuperar/", {"email": "bia@exemplo.com"}),
        APIClient().post(APP + "senhas/recuperar/", {"email": "ninguem@exemplo.com"}),
    ]

    assert [r.status_code for r in respostas] == [204, 204, 204, 204]
    assert {r.content for r in respostas} == {b""}


def test_ca28_o_limite_de_recuperacao_e_o_mesmo_do_site(diretor: Usuario) -> None:
    mail.outbox.clear()
    for rota in ("/api/v1/acesso/senhas/recuperar/", APP + "senhas/recuperar/") * 2:
        APIClient().post(rota, {"email": "bia@exemplo.com"})

    # Três pedidos por hora por e-mail, somando site e app: o quarto não envia.
    assert len(mail.outbox) == 3


def test_ca28_redefinicao_pelo_app_troca_a_senha(diretor: Usuario) -> None:
    resposta = APIClient().post(
        APP + "senhas/redefinir/",
        {"token": gerar_token_de_recuperacao(diretor), "senha": "outra-frase-bem-comprida"},
    )

    assert resposta.status_code == 204
    diretor.refresh_from_db()
    assert diretor.check_password("outra-frase-bem-comprida")
