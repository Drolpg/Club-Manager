"""Repetir a geração do convite não cria outro, e o link nunca fica guardado (ADR-030, RNF-07)."""

import logging
import uuid
from typing import Any

import pytest
from django.db import connection
from rest_framework.test import APIClient

from acesso.models import Convite

pytestmark = pytest.mark.django_db

URL = "/api/v1/acesso/convites/"


def _gerar(cliente: APIClient, chave: str) -> Any:
    return cliente.post(URL, headers={"Idempotency-Key": chave})


def _tudo_em(tabela: str) -> str:
    with connection.cursor() as cursor:
        cursor.execute(f"SELECT row_to_json(t)::text FROM {tabela} t")  # noqa: S608
        return "\n".join(linha for (linha,) in cursor.fetchall())


def test_a_repeticao_recebe_409_e_ha_um_convite_so(client_admin: APIClient) -> None:
    chave = str(uuid.uuid4())
    assert _gerar(client_admin, chave).status_code == 201

    repetida = _gerar(client_admin, chave)

    assert repetida.status_code == 409
    assert repetida.json()["error"] == {
        "code": "ENVIO_JA_REGISTRADO",
        "message": "Este envio já foi registrado. Confira a lista.",
        "details": None,
    }
    assert Convite.objects.count() == 1


def test_o_convite_perdido_aparece_na_lista_e_pode_ser_regenerado(client_admin: APIClient) -> None:
    chave = str(uuid.uuid4())
    _gerar(client_admin, chave)
    _gerar(client_admin, chave)

    (perdido,) = client_admin.get(URL).json()

    assert client_admin.post(f"{URL}{perdido['id']}/regenerar/").status_code == 201


def test_nem_o_link_nem_o_token_ficam_na_tabela_no_log_ou_na_auditoria(
    client_admin: APIClient, caplog: pytest.LogCaptureFixture
) -> None:
    chave = str(uuid.uuid4())
    with caplog.at_level(logging.DEBUG):
        link: str = _gerar(client_admin, chave).json()["link"]
        repetida = _gerar(client_admin, chave)
    token = link.rsplit("/", 1)[1]
    guardado = _tudo_em("kernel_chavedeidempotencia")
    auditado = _tudo_em("auditoria_registrodeauditoria")

    # As duas buscas olham para linhas que existem mesmo.
    assert chave in guardado
    assert "CONVITE_GERADO" in auditado
    for segredo in (link, token):
        for lugar in (guardado, auditado, caplog.text, repetida.content.decode()):
            assert segredo not in lugar
