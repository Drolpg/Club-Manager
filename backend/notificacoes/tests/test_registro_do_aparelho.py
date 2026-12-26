"""O app registra o aparelho para push com o token de acesso da sessão do aplicativo (RF-157; RN-029)."""

import threading
import uuid
from typing import Any

import pytest
from django.db import connection
from rest_framework.test import APIClient

from notificacoes.models import AparelhoDePush, MotivoDaDesativacao
from notificacoes.services import aparelhos
from tests.apoio import SENHA, Usuario, cliente_de, criar_diretor

pytestmark = pytest.mark.django_db

ENTRAR_NO_APP = "/api/v1/acesso/app/sessao/"
APARELHOS = "/api/v1/notificacoes/aparelhos/"
# Endereço de entrega inventado, como o provedor daria a um aparelho.
DISPUTADO = "fcm:disputado"


def _entrar_no_app(usuario: Usuario, instalacao_id: uuid.UUID | None = None) -> tuple[APIClient, uuid.UUID]:
    resposta = APIClient().post(
        ENTRAR_NO_APP,
        {
            "identificador": usuario.nome_de_usuario,
            "senha": SENHA,
            "aparelho": {
                "instalacao_id": str(instalacao_id or uuid.uuid4()),
                "plataforma": "ANDROID",
                "modelo": "Pixel 8",
            },
        },
    )
    assert resposta.status_code == 200, resposta.content
    corpo = resposta.json()
    cliente = APIClient()
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {corpo['token_de_acesso']}")
    return cliente, uuid.UUID(corpo["sessao"]["id"])


def _registrar(cliente: APIClient, entrega: str = "fcm:entrega-a", plataforma: str = "ANDROID") -> Any:
    return cliente.post(APARELHOS, {"token_de_push": entrega, "plataforma": plataforma})


def test_ca01_registra_o_aparelho_da_sessao_do_app_sem_devolver_o_token(diretor: Usuario) -> None:
    cliente, sessao_id = _entrar_no_app(diretor)

    resposta = _registrar(cliente)

    assert resposta.status_code == 204
    assert resposta.content == b""
    aparelho = AparelhoDePush.objects.ativos().get()
    assert (aparelho.usuario_id, aparelho.sessao_id, aparelho.token_de_push, aparelho.plataforma) == (
        diretor.id,
        sessao_id,
        "fcm:entrega-a",
        "ANDROID",
    )


def test_ca02_sem_token_de_acesso_responde_401(db: None) -> None:
    resposta = _registrar(APIClient())

    assert resposta.status_code == 401
    assert resposta.json()["error"]["code"] == "NOT_AUTHENTICATED"
    assert not AparelhoDePush.objects.exists()


def test_ca02_com_a_sessao_do_app_encerrada_responde_401(diretor: Usuario) -> None:
    cliente, _ = _entrar_no_app(diretor)
    assert cliente.delete(ENTRAR_NO_APP).status_code == 204

    resposta = _registrar(cliente)

    assert resposta.status_code == 401
    assert not AparelhoDePush.objects.exists()


def test_ca02_pela_sessao_do_site_responde_403(diretor: Usuario) -> None:
    resposta = _registrar(cliente_de(diretor))

    assert resposta.status_code == 403
    assert resposta.json()["error"]["code"] == "PERMISSION_DENIED"
    assert not AparelhoDePush.objects.exists()


def test_ca03_o_mesmo_token_em_outro_usuario_desativa_o_registro_anterior(diretor: Usuario) -> None:
    outro = criar_diretor("caio")
    do_diretor, sessao_do_diretor = _entrar_no_app(diretor)
    do_outro, sessao_do_outro = _entrar_no_app(outro)
    _registrar(do_diretor, "fcm:compartilhado")

    assert _registrar(do_outro, "fcm:compartilhado").status_code == 204

    anterior = AparelhoDePush.objects.get(sessao_id=sessao_do_diretor)
    assert (anterior.desativado_em is not None, anterior.token_de_push, anterior.motivo_da_desativacao) == (
        True,
        "",
        MotivoDaDesativacao.TOKEN_EM_OUTRO_REGISTRO,
    )
    assert AparelhoDePush.objects.ativos().get().sessao_id == sessao_do_outro


def test_ca04_outro_token_na_mesma_sessao_substitui_e_o_mesmo_token_nao_muda_nada(diretor: Usuario) -> None:
    cliente, _ = _entrar_no_app(diretor)
    _registrar(cliente, "fcm:primeiro")

    _registrar(cliente, "fcm:segundo")
    _registrar(cliente, "fcm:segundo")

    assert AparelhoDePush.objects.count() == 2
    antigo = AparelhoDePush.objects.get(desativado_em__isnull=False)
    assert antigo.motivo_da_desativacao == MotivoDaDesativacao.TOKEN_SUBSTITUIDO
    assert [a.token_de_push for a in AparelhoDePush.objects.ativos()] == ["fcm:segundo"]


@pytest.mark.parametrize(
    "corpo",
    [
        {"token_de_push": "", "plataforma": "ANDROID"},
        {"token_de_push": "x" * 1025, "plataforma": "ANDROID"},
        {"token_de_push": "com espaço", "plataforma": "ANDROID"},
        {"token_de_push": "fcm:ok", "plataforma": "IOS"},
        {"token_de_push": "fcm:ok", "plataforma": "WEB"},
        {"plataforma": "ANDROID"},
        {"token_de_push": "fcm:ok"},
    ],
)
def test_ca05_token_ou_plataforma_fora_do_formato_sao_recusados(
    diretor: Usuario, corpo: dict[str, Any]
) -> None:
    cliente, _ = _entrar_no_app(diretor)

    resposta = cliente.post(APARELHOS, corpo)

    assert resposta.status_code == 400
    erro = resposta.json()["error"]
    assert erro["code"] == "VALIDATION_ERROR"
    assert set(erro["details"]) & {"token_de_push", "plataforma"}
    assert not AparelhoDePush.objects.exists()


@pytest.mark.django_db(transaction=True)
def test_ca03_dois_registros_ao_mesmo_tempo_deixam_um_ativo() -> None:
    usuarios = [criar_diretor("bia"), criar_diretor("caio")]
    sessoes = [uuid.uuid7(), uuid.uuid7()]
    barreira = threading.Barrier(2)
    erros: list[BaseException] = []

    def registrar(indice: int) -> None:
        try:
            barreira.wait()
            aparelhos.registrar(
                usuario_id=usuarios[indice].id,
                sessao_id=sessoes[indice],
                token_de_push=DISPUTADO,
                plataforma="ANDROID",
            )
        except BaseException as erro:
            erros.append(erro)
        finally:
            connection.close()

    linhas = [threading.Thread(target=registrar, args=(i,)) for i in range(2)]
    for linha in linhas:
        linha.start()
    for linha in linhas:
        linha.join()

    assert erros == []
    assert AparelhoDePush.objects.ativos().filter(token_de_push=DISPUTADO).count() == 1
    assert AparelhoDePush.objects.count() == 2
