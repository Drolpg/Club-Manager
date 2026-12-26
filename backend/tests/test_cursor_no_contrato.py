"""O cursor que não existe responde 404 em toda lista, e o contrato o declara (ADR-025).

Quem confere o contrato é o plugin dos testes: a resposta que ele não declara faz o teste falhar.
"""

import uuid

import pytest
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db


@pytest.mark.parametrize(
    "lista",
    [
        "comunicacao/comunicados/despublicados/",
        "comunicacao/documentos/",
        "eventos/",
        "financeiro/entradas/",
        "financeiro/estornos/",
        "financeiro/saidas/",
    ],
)
def test_cursor_que_nao_existe(client_admin: APIClient, lista: str) -> None:
    resposta = client_admin.get(f"/api/v1/{lista}", {"antes": str(uuid.uuid4())})

    assert resposta.status_code == 404
    assert resposta.json()["error"]["code"] == "NOT_FOUND"
