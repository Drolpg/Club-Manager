"""A busca no título e no local da lista de eventos (RF-172)."""

from typing import Any

import pytest

from eventos.services import eventos
from eventos.tests.conftest import daqui_a, proposta
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

LISTA = "/api/v1/eventos/"


def _propor(papeis: dict[str, Usuario], **mudar: Any) -> str:
    return str(eventos.propor(papeis["proponente"].id, **proposta(**mudar)).id)


def _pagina(usuario: Usuario, **parametros: Any) -> dict[str, Any]:
    resposta = apoio.cliente_de(usuario).get(LISTA, parametros)
    assert resposta.status_code == 200, resposta.content
    corpo: dict[str, Any] = resposta.json()
    return corpo


def _ids(usuario: Usuario, **parametros: Any) -> list[str]:
    return [item["id"] for item in _pagina(usuario, **parametros)["itens"]]


def test_acha_no_titulo_e_no_local_com_filtros_e_cursor(papeis: dict[str, Usuario]) -> None:
    comum = papeis["comum"]
    no_titulo = _propor(papeis, titulo="Confraternização de São João", inicio=daqui_a(9))
    no_local = _propor(papeis, titulo="Amistoso", local="GINÁSIO SAO JOAO", inicio=daqui_a(8))
    fora = _propor(papeis, titulo="Treino", descricao="Depois do São João", inicio=daqui_a(7))

    assert _ids(comum, busca="sao joao") == [no_titulo, no_local]
    assert _ids(comum, busca="ginasio") == [no_local]
    assert _ids(comum, busca="São João", situacao="PUBLICADO") == []
    assert _ids(comum, busca="depois do") == []
    assert _ids(comum, busca="%%") == []

    pagina = _pagina(comum, busca="sao joao", limite=1)
    assert ([i["id"] for i in pagina["itens"]], pagina["tem_mais"]) == ([no_titulo], True)
    pagina = _pagina(comum, busca="sao joao", limite=1, antes=no_titulo)
    assert ([i["id"] for i in pagina["itens"]], pagina["tem_mais"]) == ([no_local], False)
    assert _ids(comum, busca="sao joao", antes=fora) == []
