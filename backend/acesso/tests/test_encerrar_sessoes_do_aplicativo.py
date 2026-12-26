"""Sair, ver os próprios aparelhos e encerrar sessões do aplicativo, pelo usuário e pelo admin.

CA-15 a CA-19, e a parte do CA-29, CA-31 e CA-32 destas rotas.
"""

import json
import logging
import uuid
from datetime import timedelta
from typing import Any

import pytest
from django.conf import settings
from django.utils import timezone
from rest_framework.test import APIClient

import acesso.public
from acesso.domain import sessao_do_aplicativo as regras
from acesso.models import ModoDeEntrada, MotivoDoEncerramento, Plataforma, SessaoDoAplicativo, Usuario
from acesso.services import sessao_do_aplicativo as servico
from auditoria import public as auditoria
from kernel import events
from tests import apoio

pytestmark = pytest.mark.django_db

APP = "/api/v1/acesso/app/"
MINHAS = "/api/v1/acesso/sessoes-do-aplicativo/"


def _abrir(usuario: Usuario, modelo: str = "Pixel 8", **extra: Any) -> tuple[SessaoDoAplicativo, str]:
    return servico.abrir(
        usuario=usuario,
        instalacao_id=uuid.uuid4(),
        plataforma=Plataforma.ANDROID,
        modelo=modelo,
        modo=ModoDeEntrada.SENHA,
        agora=extra.get("agora", timezone.now()),
    )


def _com_token(token: str) -> APIClient:
    cliente = APIClient(enforce_csrf_checks=True)
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return cliente


def _do_usuario(usuario: Usuario) -> str:
    return f"/api/v1/acesso/usuarios/{usuario.id}/sessoes-do-aplicativo/"


@pytest.fixture
def publicados(tratadores_de_eventos: None) -> list[acesso.public.SessaoDoAplicativoEncerrada]:
    lista: list[acesso.public.SessaoDoAplicativoEncerrada] = []
    events.subscribe(acesso.public.SessaoDoAplicativoEncerrada, lista.append)
    return lista


def _encerramentos(usuario: Usuario) -> list[auditoria.Registro]:
    registros = auditoria.historico_do_item("usuario", usuario.id)
    return [r for r in registros if r.acao == "SESSAO_DO_APLICATIVO_ENCERRADA"]


# Sair.


def test_ca15_sair_encerra_a_sessao_e_o_registro_continua(diretor: Usuario) -> None:
    sessao, token = _abrir(diretor)
    cliente = _com_token(token)

    assert cliente.delete(APP + "sessao/").status_code == 204

    sessao.refresh_from_db()
    assert sessao.motivo_do_encerramento == MotivoDoEncerramento.SAIDA
    assert cliente.get(MINHAS).status_code == 401
    assert SessaoDoAplicativo.objects.filter(pk=sessao.pk).exists()


# Meus aparelhos.


def test_ca16_lista_so_as_proprias_sessoes_validas_com_a_atual_marcada(
    diretor: Usuario, admin: Usuario
) -> None:
    agora = timezone.now()
    atual, token = _abrir(diretor, "Pixel 8", agora=agora)
    tablet, _ = _abrir(diretor, "Galaxy Tab", agora=agora - timedelta(hours=1))
    antigo, _ = _abrir(diretor, "Moto G", agora=agora - timedelta(days=2))
    encerrada, _ = _abrir(diretor, "Encerrado", agora=agora)
    servico.sair(ator=diretor, sessao_id=encerrada.id)
    _abrir(diretor, "Vencido", agora=agora - regras.PRAZO_SEM_USO - timedelta(days=1))
    _abrir(admin, "Do admin")

    resposta = _com_token(token).get(MINHAS)

    assert resposta.status_code == 200
    itens = resposta.json()
    assert [i["modelo"] for i in itens] == ["Pixel 8", "Galaxy Tab", "Moto G"]
    assert [i["atual"] for i in itens] == [True, False, False]
    assert set(itens[0]) == {"id", "plataforma", "modelo", "criada_em", "ultimo_uso_em", "atual"}
    assert {i["id"] for i in itens} == {str(atual.id), str(tablet.id), str(antigo.id)}


def test_ca16_pelo_site_a_lista_e_a_mesma_sem_sessao_atual(diretor: Usuario) -> None:
    _, token = _abrir(diretor)
    _abrir(diretor, "Galaxy Tab")

    pelo_app = _com_token(token).get(MINHAS).json()
    pelo_site = apoio.cliente_de(diretor).get(MINHAS).json()

    assert [i["id"] for i in pelo_site] == [i["id"] for i in pelo_app]
    assert {i["atual"] for i in pelo_site} == {False}


def test_ca16_a_lista_nunca_traz_token_hash_nem_instalacao(diretor: Usuario) -> None:
    sessao, token = _abrir(diretor)

    texto = _com_token(token).get(MINHAS).content.decode()

    assert token not in texto
    assert sessao.token_hash not in texto
    assert str(sessao.instalacao_id) not in texto


def test_sem_credencial_a_lista_e_negada(db: None) -> None:
    assert APIClient().get(MINHAS).status_code == 401


# Encerrar uma, ou todas.


def test_ca17_encerra_uma_das_proprias_sessoes(diretor: Usuario) -> None:
    _, token = _abrir(diretor)
    outra, de_outra = _abrir(diretor, "Galaxy Tab")

    resposta = _com_token(token).post(f"{MINHAS}{outra.id}/encerrar/")

    assert resposta.status_code == 204
    outra.refresh_from_db()
    assert outra.motivo_do_encerramento == MotivoDoEncerramento.ENCERRADA_PELO_USUARIO
    assert _com_token(de_outra).get(MINHAS).status_code == 401
    assert _com_token(token).get(MINHAS).status_code == 200


def test_ca17_a_sessao_de_outro_usuario_responde_como_inexistente(diretor: Usuario, admin: Usuario) -> None:
    _, token = _abrir(diretor)
    do_admin, _ = _abrir(admin)

    de_outro = _com_token(token).post(f"{MINHAS}{do_admin.id}/encerrar/")
    inexistente = _com_token(token).post(f"{MINHAS}{uuid.uuid4()}/encerrar/")

    assert (de_outro.status_code, de_outro.json()) == (inexistente.status_code, inexistente.json())
    assert de_outro.status_code == 404
    assert de_outro.json()["error"]["code"] == "NOT_FOUND"
    do_admin.refresh_from_db()
    assert do_admin.encerrada_em is None


def test_ca17_encerrar_de_novo_responde_sucesso_sem_novo_registro_nem_evento(
    diretor: Usuario, publicados: list[acesso.public.SessaoDoAplicativoEncerrada]
) -> None:
    _, token = _abrir(diretor)
    outra, _ = _abrir(diretor, "Galaxy Tab")
    cliente = _com_token(token)

    primeira = cliente.post(f"{MINHAS}{outra.id}/encerrar/")
    segunda = cliente.post(f"{MINHAS}{outra.id}/encerrar/")

    assert (primeira.status_code, segunda.status_code) == (204, 204)
    assert len(publicados) == 1
    assert len(_encerramentos(diretor)) == 1


def test_ca18_sair_de_todos_encerra_inclusive_a_atual_e_nao_toca_no_resto(
    diretor: Usuario, admin: Usuario, publicados: list[acesso.public.SessaoDoAplicativoEncerrada]
) -> None:
    _, token = _abrir(diretor)
    _abrir(diretor, "Galaxy Tab")
    _abrir(diretor, "Moto G")
    do_admin, _ = _abrir(admin)
    site = apoio.cliente_de(diretor)

    resposta = _com_token(token).post(f"{MINHAS}encerrar-todas/")

    assert resposta.status_code == 200
    assert resposta.json() == {"encerradas": 3}
    assert not SessaoDoAplicativo.objects.filter(usuario=diretor, encerrada_em__isnull=True).exists()
    assert _com_token(token).get(MINHAS).status_code == 401
    do_admin.refresh_from_db()
    assert do_admin.encerrada_em is None
    assert site.get("/api/v1/acesso/sessao/").json()["usuario"]["id"] == str(diretor.id)
    assert len(publicados) == 3
    assert {r.dados["motivo"] for r in _encerramentos(diretor)} == {"ENCERRADA_PELO_USUARIO"}


def test_pelo_site_a_escrita_sem_csrf_e_recusada(diretor: Usuario) -> None:
    sessao, _ = _abrir(diretor)
    cliente = APIClient(enforce_csrf_checks=True)
    cliente.force_login(diretor)

    resposta = cliente.post(f"{MINHAS}{sessao.id}/encerrar/")

    assert resposta.status_code == 403
    assert resposta.json()["error"]["code"] == "CSRF_FAILED"
    sessao.refresh_from_db()
    assert sessao.encerrada_em is None


def test_pelo_site_com_csrf_o_usuario_encerra_o_aparelho_perdido(diretor: Usuario) -> None:
    perdido, token_perdido = _abrir(diretor)
    site = apoio.cliente_de(diretor)
    site.credentials(HTTP_X_CSRFTOKEN=site.cookies[settings.CSRF_COOKIE_NAME].value)

    assert site.post(f"{MINHAS}{perdido.id}/encerrar/").status_code == 204
    assert _com_token(token_perdido).get(MINHAS).status_code == 401


# O admin.


def test_ca19_o_admin_lista_e_encerra_uma_sessao_de_um_usuario(diretor: Usuario, admin: Usuario) -> None:
    perdido, token_perdido = _abrir(diretor)
    _abrir(diretor, "Galaxy Tab")
    _, token_admin = _abrir(admin)
    cliente = _com_token(token_admin)

    lista = cliente.get(_do_usuario(diretor))
    resposta = cliente.post(f"{_do_usuario(diretor)}{perdido.id}/encerrar/")

    assert lista.status_code == 200
    assert len(lista.json()) == 2
    assert {i["atual"] for i in lista.json()} == {False}
    assert resposta.status_code == 204
    perdido.refresh_from_db()
    assert perdido.motivo_do_encerramento == MotivoDoEncerramento.ENCERRADA_PELO_ADMIN
    assert _com_token(token_perdido).get(MINHAS).status_code == 401
    [registro] = _encerramentos(diretor)
    assert registro.ator_id == admin.id


def test_ca19_o_admin_encerra_todas_as_sessoes_de_um_usuario(diretor: Usuario, admin: Usuario) -> None:
    _abrir(diretor)
    _abrir(diretor, "Galaxy Tab")
    site = apoio.cliente_de(admin)
    site.credentials(HTTP_X_CSRFTOKEN=site.cookies[settings.CSRF_COOKIE_NAME].value)

    resposta = site.post(f"{_do_usuario(diretor)}encerrar-todas/")

    assert resposta.status_code == 200
    assert resposta.json() == {"encerradas": 2}
    assert {r.ator_id for r in _encerramentos(diretor)} == {admin.id}
    assert {r.dados["motivo"] for r in _encerramentos(diretor)} == {"ENCERRADA_PELO_ADMIN"}


def test_ca19_quem_nao_e_admin_e_negado(diretor: Usuario, admin: Usuario) -> None:
    do_admin, _ = _abrir(admin)
    _, token = _abrir(diretor)
    cliente = _com_token(token)

    respostas = [
        cliente.get(_do_usuario(admin)),
        cliente.post(f"{_do_usuario(admin)}{do_admin.id}/encerrar/"),
        cliente.post(f"{_do_usuario(admin)}encerrar-todas/"),
    ]

    assert {r.status_code for r in respostas} == {403}
    assert {r.json()["error"]["code"] for r in respostas} == {"PERMISSION_DENIED"}
    do_admin.refresh_from_db()
    assert do_admin.encerrada_em is None


def test_ca19_usuario_ou_sessao_inexistente_responde_404_ao_admin(diretor: Usuario, admin: Usuario) -> None:
    de_outro, _ = _abrir(admin)
    _, token_admin = _abrir(admin, "iPad")
    cliente = _com_token(token_admin)
    ninguem = f"/api/v1/acesso/usuarios/{uuid.uuid4()}/sessoes-do-aplicativo/"

    respostas = [
        cliente.get(ninguem),
        cliente.post(f"{ninguem}encerrar-todas/"),
        cliente.post(f"{_do_usuario(diretor)}{de_outro.id}/encerrar/"),
        cliente.post(f"{_do_usuario(diretor)}{uuid.uuid4()}/encerrar/"),
    ]

    assert {r.status_code for r in respostas} == {404}
    de_outro.refresh_from_db()
    assert de_outro.encerrada_em is None


# Quem pode, e o segredo.


def test_ca32_diretor_sem_cargo_nem_admin_lista_e_encerra_as_proprias(diretor: Usuario) -> None:
    assert not diretor.admin
    _, token = _abrir(diretor)
    outra, _ = _abrir(diretor, "Galaxy Tab")
    cliente = _com_token(token)

    assert cliente.get(MINHAS).status_code == 200
    assert cliente.post(f"{MINHAS}{outra.id}/encerrar/").status_code == 204
    assert cliente.post(f"{MINHAS}encerrar-todas/").json() == {"encerradas": 1}


def test_ca29_ca31_cada_encerramento_destas_rotas_tem_um_registro_e_um_evento_sem_segredo(
    diretor: Usuario,
    admin: Usuario,
    publicados: list[acesso.public.SessaoDoAplicativoEncerrada],
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.DEBUG)
    sessoes = [_abrir(diretor, f"Aparelho {i}") for i in range(4)]
    _, token_admin = _abrir(admin)
    cliente = _com_token(sessoes[0][1])

    erro = cliente.post(f"{MINHAS}{uuid.uuid4()}/encerrar/")
    cliente.post(f"{MINHAS}{sessoes[1][0].id}/encerrar/")
    _com_token(token_admin).post(f"{_do_usuario(diretor)}{sessoes[2][0].id}/encerrar/")
    cliente.post(f"{MINHAS}encerrar-todas/")

    assert sorted(e.sessao_id for e in publicados) == sorted(s.id for s, _ in sessoes)
    registros = _encerramentos(diretor)
    assert sorted(r.dados["sessao_id"] for r in registros) == sorted(str(s.id) for s, _ in sessoes)
    texto = json.dumps([r.dados for r in registros]) + caplog.text + erro.content.decode()
    for sessao, token in sessoes:
        assert token not in texto
        assert sessao.token_hash not in texto
