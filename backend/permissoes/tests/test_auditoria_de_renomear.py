"""Renomear um cargo ou setor registra o nome antigo e o novo, que não são dados pessoais."""

from typing import Any

import pytest
from rest_framework.test import APIClient

from auditoria import public as auditoria
from permissoes.models import Cargo, Setor

pytestmark = pytest.mark.django_db


@pytest.mark.parametrize(
    ("rota", "modelo", "item"), [("cargos", Cargo, "cargo"), ("setores", Setor, "setor")]
)
def test_renomear_registra_o_nome_antigo_e_o_novo(
    client_admin: APIClient, rota: str, modelo: Any, item: str
) -> None:
    alvo = modelo.objects.create(nome="Nome antigo")

    resposta = client_admin.post(f"/api/v1/permissoes/{rota}/{alvo.id}/renomear/", {"nome": " Nome novo "})

    assert resposta.status_code == 200
    [registro] = auditoria.historico_do_item(item, alvo.id)
    assert registro.dados == {"nome_anterior": "Nome antigo", "nome": "Nome novo"}
