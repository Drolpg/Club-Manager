"""Duas pessoas definem a chave Pix padrão ao mesmo tempo: a segunda recebe 409, e não 500 (RF-052)."""

from typing import Any

import pytest

from auditoria import public as auditoria
from financeiro.models import ChavePix
from financeiro.tests.apoio_concorrencia import Tarefa, admin_e_cliente, cruzar
from financeiro.tests.conftest import BASE_FIN, client, garantir_chave_pix
from kernel.errors import BusinessError

pytestmark = pytest.mark.django_db(transaction=True)

CHAVES = f"{BASE_FIN}chaves-pix/"


def _pedir(cliente: Any, rota: str, corpo: dict[str, Any]) -> Tarefa:
    def pedir() -> None:
        resposta = cliente.post(rota, corpo, format="json")
        if resposta.status_code >= 400:
            erro = resposta.json()["error"]
            raise BusinessError(f"{resposta.status_code} {erro['code']}", erro["message"])

    return pedir


def _nova(nome: str) -> dict[str, Any]:
    return {
        "tipo": "EMAIL",
        "chave": f"{nome}@clube.example",
        "nome_recebedor": "Clube Exemplo",
        "cidade": "Campinas",
        "padrao": True,
    }


@pytest.mark.parametrize("havia_padrao", [True, False])
@pytest.mark.parametrize("comando", ["marcar", "cadastrar"])
def test_a_segunda_recebe_conflito_e_so_uma_fica_padrao(comando: str, havia_padrao: bool) -> None:
    admin, c_admin = admin_e_cliente()
    if havia_padrao:
        garantir_chave_pix(c_admin, padrao=True)
    corpos: list[dict[str, Any]] = [{}, {}]
    if comando == "marcar":
        rotas = [f"{CHAVES}{garantir_chave_pix(c_admin, padrao=False)}/marcar-padrao/" for _ in range(2)]
    else:
        rotas = [CHAVES, CHAVES]
        corpos = [_nova("primeira"), _nova("segunda")]
    antes = ChavePix.objects.count()

    # A primeira para com a chave nova já gravada como padrão e a transação ainda aberta.
    resultados = cruzar(
        _pedir(c_admin, rotas[0], corpos[0]),
        _pedir(client(admin), rotas[1], corpos[1]),
        modulo=auditoria,
        funcao="registrar",
    )

    assert resultados == ("sucesso", "409 CHAVE_PIX_PADRAO_ALTERADA")
    assert ChavePix.objects.filter(padrao=True).count() == 1
    assert ChavePix.objects.count() == antes + (1 if comando == "cadastrar" else 0)
