"""O filtro "só não lidas" da caixa de entrada (RF-172)."""

import uuid
from typing import Any

import pytest
from rest_framework.test import APIClient

from notificacoes import public
from notificacoes.models import Notificacao
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/notificacoes/"


def _criar(usuario: Usuario, chave: str, tipo: str) -> str:
    public.notificar(
        tipo=tipo,
        destinatarios=[usuario.id],
        titulo="Título",
        texto="Texto",
        item_tipo="usuario",
        item_id=uuid.uuid7(),
        caminho="/item",
        chave=chave,
    )
    return str(Notificacao.objects.get(destinatario_id=usuario.id, chave=chave).id)


def _caixa(client: APIClient, **parametros: Any) -> tuple[list[str], bool]:
    resposta = client.get(BASE, parametros)
    assert resposta.status_code == 200, resposta.content
    corpo = resposta.json()
    return [item["id"] for item in corpo["itens"]], corpo["tem_mais"]


def test_so_as_nao_lidas_do_proprio_usuario_com_cursor(
    tipos_de_teste: tuple[str, str], admin: Usuario, diretor: Usuario, client_diretor: APIClient
) -> None:
    informativo = tipos_de_teste[1]
    a, b, c = (_criar(diretor, chave, informativo) for chave in "abc")
    _criar(admin, "do-admin", informativo)
    client_diretor.post(f"{BASE}{b}/ler/")

    assert _caixa(client_diretor, nao_lidas=1) == ([c, a], False)
    assert _caixa(client_diretor, nao_lidas="true", limite=1) == ([c], True)
    assert _caixa(client_diretor, nao_lidas=0) == ([c, b, a], False)
    assert _caixa(client_diretor) == ([c, b, a], False)

    # Ler a última recebida não quebra a página seguinte: o cursor continua valendo.
    client_diretor.post(f"{BASE}{c}/ler/")
    assert _caixa(client_diretor, nao_lidas=1, antes=c) == ([a], False)


def test_valor_que_nao_e_sim_nem_nao_e_entrada_invalida(client_diretor: APIClient) -> None:
    resposta = client_diretor.get(BASE, {"nao_lidas": "talvez"})

    assert resposta.status_code == 400
    assert resposta.json()["error"]["code"] == "VALIDATION_ERROR"
    assert set(resposta.json()["error"]["details"]) == {"nao_lidas"}
