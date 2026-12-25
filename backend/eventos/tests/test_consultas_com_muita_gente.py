"""O formulário e o detalhe do evento não consultam o banco por pessoa."""

from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from eventos.tests.conftest import diretor, proposta
from tests import apoio

pytestmark = pytest.mark.django_db

BASE = "/api/v1/eventos/"


def _ler(cliente: APIClient, rota: str) -> tuple[int, Any]:
    with CaptureQueriesContext(connection) as consultas:
        resposta = cliente.get(rota)
    assert resposta.status_code == 200, resposta.content
    return len(consultas), resposta.json()


def test_as_referencias_do_evento_nao_consultam_por_pessoa() -> None:
    cliente = apoio.cliente_de(diretor("leitora", "eventos.propor", "eventos.aprovar"))
    for i in range(2):
        diretor(f"um{i}", "eventos.aprovar")
    com_poucos, _ = _ler(cliente, f"{BASE}referencias/")
    for i in range(10):
        diretor(f"dois{i}", "eventos.aprovar")

    com_muitos, dados = _ler(cliente, f"{BASE}referencias/")

    assert len(dados["aprovadores_eventos"]) == 13
    assert len(dados["aprovadores_elegiveis"]) == 12
    assert com_muitos == com_poucos


def test_o_detalhe_do_evento_nao_consulta_por_pessoa() -> None:
    cliente = apoio.cliente_de(diretor("leitora", "eventos.propor"))
    corpo = proposta()
    corpo["inicio"], corpo["categoria_id"] = corpo["inicio"].isoformat(), str(corpo["categoria_id"])
    criado = cliente.post(BASE, corpo, format="json")
    assert criado.status_code == 201, criado.content
    rota = f"{BASE}{criado.json()['id']}/"
    diretor("uma")
    com_poucos, _ = _ler(cliente, rota)
    for i in range(10):
        diretor(f"dois{i}")

    com_muitos, dados = _ler(cliente, rota)

    nomes = [p["nome"] for p in dados["presencas"]["sem_resposta"]]
    assert len(nomes) == 12
    assert nomes == sorted(nomes, key=str.lower)
    assert com_muitos == com_poucos
