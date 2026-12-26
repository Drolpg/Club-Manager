"""A caixa diz ao cliente qual é o item da notificação, para o app abrir a própria tela (RF-160; ADR-024)."""

import uuid

import pytest
from rest_framework.test import APIClient

from notificacoes import public
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/notificacoes/"


def _notificar(tipo: str, usuario: Usuario, item_id: uuid.UUID) -> None:
    public.notificar(
        tipo=tipo,
        destinatarios=[usuario.id],
        titulo="Cobrança nova",
        texto="Uma cobrança foi emitida.",
        item_tipo="cobranca",
        item_id=item_id,
        caminho=f"/cobrancas/{item_id}",
        chave=f"cobranca:{item_id}",
    )


def test_a_caixa_traz_o_tipo_e_o_id_do_item_e_o_caminho_do_site(
    tipos_de_teste: tuple[str, str], diretor: Usuario, client_diretor: APIClient
) -> None:
    item_id = uuid.uuid7()
    _notificar(tipos_de_teste[0], diretor, item_id)

    (item,) = client_diretor.get(BASE).json()["itens"]

    assert (item["item_tipo"], item["item_id"], item["caminho"]) == (
        "cobranca",
        str(item_id),
        f"/cobrancas/{item_id}",
    )


def test_ler_a_notificacao_tambem_traz_o_item(
    tipos_de_teste: tuple[str, str], diretor: Usuario, client_diretor: APIClient
) -> None:
    item_id = uuid.uuid7()
    _notificar(tipos_de_teste[1], diretor, item_id)
    notificacao_id = client_diretor.get(BASE).json()["itens"][0]["id"]

    lida = client_diretor.post(f"{BASE}{notificacao_id}/ler/").json()

    assert (lida["item_tipo"], lida["item_id"]) == ("cobranca", str(item_id))
    assert lida["lida_em"] is not None
