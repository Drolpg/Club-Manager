"""Autenticação pelo token de acesso da sessão do aplicativo (CA-07 a CA-11)."""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from acesso.domain import sessao_do_aplicativo as regras
from acesso.domain import token_de_acesso
from acesso.models import ModoDeEntrada, Plataforma, SessaoDoAplicativo, Usuario
from acesso.services import sessao_do_aplicativo as servico
from tests import apoio

pytestmark = pytest.mark.django_db

AGORA = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)
TEXTO_QUALQUER = "nao-e-um-token"


def _abrir(usuario: Usuario, agora: datetime = AGORA) -> tuple[SessaoDoAplicativo, str]:
    return servico.abrir(
        usuario=usuario,
        instalacao_id=uuid.uuid4(),
        plataforma=Plataforma.ANDROID,
        modelo="Pixel 8",
        modo=ModoDeEntrada.SENHA,
        agora=agora,
    )


# O serviço.


def test_token_valido_devolve_o_dono_e_a_sessao(diretor: Usuario) -> None:
    sessao, token = _abrir(diretor)

    resultado = servico.autenticar(token=token, agora=AGORA)

    assert resultado is not None
    assert resultado[0] == diretor
    assert resultado[1].pk == sessao.pk


def test_formato_invalido_nem_consulta_o_banco(django_assert_num_queries: Any) -> None:
    with django_assert_num_queries(0):
        assert servico.autenticar(token=TEXTO_QUALQUER, agora=AGORA) is None


def test_token_desconhecido_nao_vale(db: None) -> None:
    assert servico.autenticar(token=token_de_acesso.gerar(), agora=AGORA) is None


def test_sessao_encerrada_nao_vale(diretor: Usuario) -> None:
    sessao, token = _abrir(diretor)
    servico.sair(ator=diretor, sessao_id=sessao.id, agora=AGORA)

    assert servico.autenticar(token=token, agora=AGORA) is None


def test_sessao_vencida_nao_vale(diretor: Usuario) -> None:
    _, token = _abrir(diretor)

    assert servico.autenticar(token=token, agora=AGORA + regras.PRAZO_SEM_USO) is not None
    assert (
        servico.autenticar(token=token, agora=AGORA + regras.PRAZO_SEM_USO * 2 + timedelta(seconds=1)) is None
    )


def test_usuario_inativo_nao_vale(diretor: Usuario) -> None:
    _, token = _abrir(diretor)
    Usuario.objects.filter(pk=diretor.pk).update(situacao="INATIVO")

    assert servico.autenticar(token=token, agora=AGORA) is None


def test_ca11_o_ultimo_uso_e_gravado_no_maximo_uma_vez_no_intervalo(diretor: Usuario) -> None:
    sessao, token = _abrir(diretor)

    servico.autenticar(token=token, agora=AGORA + timedelta(minutes=4))
    assert SessaoDoAplicativo.objects.get(pk=sessao.pk).ultimo_uso_em == AGORA

    servico.autenticar(token=token, agora=AGORA + timedelta(minutes=5))
    assert SessaoDoAplicativo.objects.get(pk=sessao.pk).ultimo_uso_em == AGORA + timedelta(minutes=5)

    servico.autenticar(token=token, agora=AGORA + timedelta(minutes=9))
    assert SessaoDoAplicativo.objects.get(pk=sessao.pk).ultimo_uso_em == AGORA + timedelta(minutes=5)


def test_o_uso_renova_o_prazo(diretor: Usuario) -> None:
    _, token = _abrir(diretor)
    servico.autenticar(token=token, agora=AGORA + timedelta(days=29))

    assert servico.autenticar(token=token, agora=AGORA + timedelta(days=58)) is not None


# Pela API: o cabeçalho de autorização em qualquer rota logada.

MINHAS_PERMISSOES = "/api/v1/permissoes/minhas/"
TELEFONE = "/api/v1/acesso/telefone/"


def _com_token(token: str, **extra: Any) -> APIClient:
    cliente = APIClient(enforce_csrf_checks=True, **extra)
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return cliente


def _sessao_agora(usuario: Usuario) -> tuple[SessaoDoAplicativo, str]:
    return _abrir(usuario, timezone.now())


def test_ca07_com_o_token_a_leitura_responde_como_para_o_site(diretor: Usuario) -> None:
    _, token = _sessao_agora(diretor)

    pelo_app = _com_token(token).get(MINHAS_PERMISSOES)
    pelo_site = apoio.cliente_de(diretor).get(MINHAS_PERMISSOES)

    assert pelo_app.status_code == 200
    assert pelo_app.json() == pelo_site.json()


def test_ca07_com_o_token_a_escrita_dispensa_cookie_e_csrf(diretor: Usuario) -> None:
    _, token = _sessao_agora(diretor)

    resposta = _com_token(token).post(TELEFONE, {"telefone": "11977776666"})

    assert resposta.status_code == 200
    assert resposta.json() == {"telefone": "11977776666"}


def test_ca08_todo_token_que_nao_vale_tem_a_mesma_resposta_de_quem_nao_mandou_nada(
    diretor: Usuario, admin: Usuario
) -> None:
    encerrada, de_encerrada = _sessao_agora(diretor)
    servico.sair(ator=diretor, sessao_id=encerrada.id)
    _, de_vencida = _abrir(diretor, timezone.now() - regras.PRAZO_SEM_USO - timedelta(days=1))
    _, de_inativo = _sessao_agora(admin)
    Usuario.objects.filter(pk=admin.pk).update(situacao="INATIVO")

    respostas = [
        APIClient().get(MINHAS_PERMISSOES),
        _com_token("mal-formado").get(MINHAS_PERMISSOES),
        _com_token(token_de_acesso.gerar()).get(MINHAS_PERMISSOES),
        _com_token(de_encerrada).get(MINHAS_PERMISSOES),
        _com_token(de_vencida).get(MINHAS_PERMISSOES),
        _com_token(de_inativo).get(MINHAS_PERMISSOES),
    ]

    assert {r.status_code for r in respostas} == {401}
    assert {r.json()["error"]["code"] for r in respostas} == {"NOT_AUTHENTICATED"}
    assert len({r.content for r in respostas}) == 1


@pytest.mark.parametrize("cabecalho", ["Bearer", "Bearer um dois", "Bearer ç"])
def test_ca08_cabecalho_bearer_quebrado_e_recusado(db: None, cabecalho: str) -> None:
    cliente = APIClient()
    cliente.credentials(HTTP_AUTHORIZATION=cabecalho)

    resposta = cliente.get(MINHAS_PERMISSOES)

    assert resposta.status_code == 401
    assert resposta.json()["error"]["code"] == "NOT_AUTHENTICATED"


def test_ca09_token_invalido_nao_cai_para_o_cookie_valido(diretor: Usuario) -> None:
    cliente = apoio.cliente_de(diretor)
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {token_de_acesso.gerar()}")

    resposta = cliente.get(MINHAS_PERMISSOES)

    assert resposta.status_code == 401
    assert resposta.json()["error"]["code"] == "NOT_AUTHENTICATED"


def test_ca09_so_com_cookie_a_escrita_continua_exigindo_csrf(diretor: Usuario) -> None:
    cliente = APIClient(enforce_csrf_checks=True)
    cliente.force_login(diretor)

    resposta = cliente.post(TELEFONE, {"telefone": "11977776666"})

    assert resposta.status_code == 403
    assert resposta.json()["error"]["code"] == "CSRF_FAILED"


def test_outro_esquema_de_autorizacao_fica_com_a_sessao_do_site(diretor: Usuario) -> None:
    cliente = apoio.cliente_de(diretor)
    cliente.credentials(HTTP_AUTHORIZATION="Basic dXN1YXJpbzpzZW5oYQ==")

    assert cliente.get(MINHAS_PERMISSOES).status_code == 200


@pytest.mark.parametrize("parametro", ["token", "access_token", "token_de_acesso"])
def test_ca10_token_na_url_nao_autentica(diretor: Usuario, parametro: str) -> None:
    _, token = _sessao_agora(diretor)

    resposta = APIClient().get(f"{MINHAS_PERMISSOES}?{parametro}={token}")

    assert resposta.status_code == 401


def test_ca11_pela_api_o_ultimo_uso_e_gravado_no_maximo_uma_vez_no_intervalo(
    diretor: Usuario, monkeypatch: pytest.MonkeyPatch
) -> None:
    sessao, token = _abrir(diretor, AGORA)
    cliente = _com_token(token)

    monkeypatch.setattr(timezone, "now", lambda: AGORA + timedelta(minutes=4))
    assert cliente.get(MINHAS_PERMISSOES).status_code == 200
    assert SessaoDoAplicativo.objects.get(pk=sessao.pk).ultimo_uso_em == AGORA

    monkeypatch.setattr(timezone, "now", lambda: AGORA + timedelta(minutes=6))
    assert cliente.get(MINHAS_PERMISSOES).status_code == 200
    assert SessaoDoAplicativo.objects.get(pk=sessao.pk).ultimo_uso_em == AGORA + timedelta(minutes=6)
