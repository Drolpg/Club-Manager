"""A recusa do mês do calendário fala o formato que a pessoa lê (`mm/aaaa`), e não o da API."""

import pytest
from rest_framework.test import APIClient

from tests import apoio


@pytest.mark.django_db
@pytest.mark.parametrize("mes", ["2026-13", "dezembro", "12/2026"])
def test_mes_invalido(mes: str) -> None:
    diretor = apoio.criar_diretor("mes.eventos")
    apoio.dar_cargo(diretor)
    cliente = APIClient()
    cliente.force_authenticate(diretor)

    resposta = cliente.get("/api/v1/eventos/calendario/", {"mes": mes})

    assert resposta.status_code == 400
    erro = resposta.json()["error"]
    assert erro["code"] == "VALIDATION_ERROR"
    assert [m["message"] for m in erro["details"]["mes"]] == ["Informe um mês válido, no formato mm/aaaa."]
