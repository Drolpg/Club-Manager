"""O `assetlinks.json`: com ele, o Android abre no app os links de acesso do clube (RF-203)."""

from typing import Any

import pytest
from rest_framework.test import APIClient

from aplicativo.tests.apoio import BASE

ROTA = f"{BASE}assetlinks/"


def test_declara_o_pacote_e_a_chave_do_app(client: APIClient, settings: Any) -> None:
    settings.IMPRESSAO_DO_APLICATIVO = "0a" * 31 + "ff"

    resposta = client.get(ROTA)

    assert resposta.status_code == 200
    assert resposta["Content-Type"] == "application/json"
    assert resposta.json() == [
        {
            "relation": ["delegate_permission/common.handle_all_urls"],
            "target": {
                "namespace": "android_app",
                "package_name": "app.clubmanager",
                "sha256_cert_fingerprints": [":".join(["0A"] * 31 + ["FF"])],
            },
        }
    ]


@pytest.mark.parametrize("aceita", ["*/*", "text/html", ""])
def test_responde_json_seja_qual_for_o_accept(client: APIClient, aceita: str) -> None:
    resposta = client.get(ROTA, headers={"accept": aceita})

    assert resposta.status_code == 200
    assert resposta["Content-Type"] == "application/json"


def test_sem_a_impressao_no_servidor_nao_declara_nada(client: APIClient, settings: Any) -> None:
    settings.IMPRESSAO_DO_APLICATIVO = ""

    resposta = client.get(ROTA)

    assert resposta.status_code == 404
    assert resposta.json()["error"]["code"] == "NOT_FOUND"


def test_so_leitura(client: APIClient) -> None:
    assert client.post(ROTA).status_code in (401, 403, 405)
