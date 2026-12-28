"""O histórico da marca em páginas (RF-193, D-25), sem mudar a resposta que o app instalado já lê."""

import uuid
from datetime import UTC, datetime
from typing import Any
from unittest import mock

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from auditoria import public as auditoria
from tests import apoio

pytestmark = pytest.mark.django_db

HISTORICO_URL = "/api/v1/marca/historico/"
TIPOS = ("marca.configuracao", "marca.ativo", "marca.estilo")


def _registrar(quantos: int, *, ator_id: uuid.UUID | None = None) -> list[str]:
    """Cria registros dos três tipos da marca; devolve os IDs dos itens, do mais novo para o mais antigo."""
    itens = [uuid.uuid7() for _ in range(quantos)]
    for posicao, item_id in enumerate(itens):
        auditoria.registrar(
            ator_id=ator_id, acao="ACAO", item_tipo=TIPOS[posicao % len(TIPOS)], item_id=item_id
        )
    return [str(item_id) for item_id in reversed(itens)]


def _percorrer(client: APIClient, limite: int) -> list[dict[str, Any]]:
    """Todas as páginas, como o site e o app as pedem."""
    paginas = []
    parametros = {"limite": str(limite)}
    while True:
        resposta = client.get(HISTORICO_URL, parametros)
        assert resposta.status_code == 200, resposta.content
        paginas.append(resposta.json())
        if not paginas[-1]["tem_mais"]:
            return paginas
        parametros["antes"] = paginas[-1]["itens"][-1]["id"]


def test_sem_parametro_a_resposta_continua_a_do_app_instalado(client_admin: APIClient) -> None:
    ator = apoio.criar_diretor("gestor")
    esperados = _registrar(25, ator_id=ator.id)

    resposta = client_admin.get(HISTORICO_URL).json()

    assert isinstance(resposta, list)
    assert [item["item_id"] for item in resposta] == esperados
    # Nem o ID do registro, que só as páginas usam, entra nela.
    assert set(resposta[0]) == {
        "ator_id",
        "ator",
        "acao",
        "item_tipo",
        "item_id",
        "justificativa",
        "dados",
        "criado_em",
    }


def test_a_pagina_traz_os_mesmos_campos_e_o_id_do_registro(client_admin: APIClient) -> None:
    ator = apoio.criar_diretor("gestor")
    _registrar(1, ator_id=ator.id)
    [antigo] = client_admin.get(HISTORICO_URL).json()

    pagina = client_admin.get(HISTORICO_URL, {"limite": 20}).json()

    assert set(pagina) == {"itens", "tem_mais"}
    [item] = pagina["itens"]
    assert uuid.UUID(item.pop("id"))
    assert item == antigo


@pytest.mark.parametrize(
    ("quantos", "tamanhos"), [(0, [0]), (19, [19]), (20, [20]), (21, [20, 1]), (45, [20, 20, 5])]
)
def test_as_paginas_somadas_sao_o_historico_inteiro(
    client_admin: APIClient, quantos: int, tamanhos: list[int]
) -> None:
    esperados = _registrar(quantos)

    paginas = _percorrer(client_admin, 20)

    assert [len(pagina["itens"]) for pagina in paginas] == tamanhos
    assert [item["item_id"] for pagina in paginas for item in pagina["itens"]] == esperados


def test_com_horarios_iguais_nenhum_registro_se_repete_nem_se_perde(client_admin: APIClient) -> None:
    with mock.patch("django.utils.timezone.now", return_value=datetime(2026, 12, 27, 12, tzinfo=UTC)):
        _registrar(9)
    inteiro = client_admin.get(HISTORICO_URL).json()
    assert len({item["criado_em"] for item in inteiro}) == 1

    for limite in (1, 2, 4):
        paginas = _percorrer(client_admin, limite)
        itens = [item for pagina in paginas for item in pagina["itens"]]
        assert [item["item_id"] for item in itens] == [item["item_id"] for item in inteiro]
        assert len({item["id"] for item in itens}) == 9


def test_so_com_o_ponto_de_partida_a_pagina_traz_20(client_admin: APIClient) -> None:
    esperados = _registrar(30)
    primeira = client_admin.get(HISTORICO_URL, {"limite": 5}).json()

    pagina = client_admin.get(HISTORICO_URL, {"antes": primeira["itens"][-1]["id"]}).json()

    assert [item["item_id"] for item in pagina["itens"]] == esperados[5:25]
    assert pagina["tem_mais"] is True


def test_registro_novo_entre_as_paginas_nao_desloca_a_seguinte(client_admin: APIClient) -> None:
    esperados = _registrar(5)
    primeira = client_admin.get(HISTORICO_URL, {"limite": 2}).json()
    _registrar(3)

    segunda = client_admin.get(HISTORICO_URL, {"limite": 2, "antes": primeira["itens"][-1]["id"]}).json()

    assert [item["item_id"] for item in primeira["itens"] + segunda["itens"]] == esperados[:4]


def test_as_consultas_nao_crescem_com_as_paginas_nem_com_as_pessoas(client_admin: APIClient) -> None:
    for numero in range(12):
        _registrar(1, ator_id=apoio.criar_diretor(f"pessoa{numero}").id)

    def consultas(**parametros: str) -> tuple[int, dict[str, Any]]:
        with CaptureQueriesContext(connection) as feitas:
            resposta = client_admin.get(HISTORICO_URL, parametros)
        # Contado já: o próximo pedido zera o registro das consultas.
        return len(feitas), resposta.json()

    com_um, _ = consultas(limite="1")
    primeira, pagina = consultas(limite="4")
    segunda, pagina = consultas(limite="4", antes=pagina["itens"][-1]["id"])
    terceira, pagina = consultas(limite="4", antes=pagina["itens"][-1]["id"])

    assert len(pagina["itens"]) == 4
    assert com_um == primeira
    # Da segunda em diante há uma a mais, a do registro de onde a página parte, e nenhuma por página.
    assert segunda == terceira == primeira + 1


def test_o_registro_de_outro_modulo_nao_serve_de_ponto_de_partida(client_admin: APIClient) -> None:
    item = uuid.uuid7()
    auditoria.registrar(ator_id=None, acao="DE_OUTRO", item_tipo="cobranca", item_id=item)
    [de_outro] = auditoria.historico_do_item("cobranca", item)

    recusas = [
        client_admin.get(HISTORICO_URL, {"limite": "20", "antes": str(antes)})
        for antes in (de_outro.id, uuid.uuid7())
    ]

    for recusa in recusas:
        assert recusa.status_code == 400
        assert recusa.json()["error"]["code"] == "VALIDATION_ERROR"
        assert recusa.json()["error"]["details"] == {"antes": ["Registro não encontrado."]}


@pytest.mark.parametrize(
    ("parametros", "campo"),
    [
        ({"limite": "0"}, "limite"),
        ({"limite": "51"}, "limite"),
        ({"limite": "muitos"}, "limite"),
        ({"limite": "20", "antes": "nao-e-id"}, "antes"),
    ],
)
def test_parametro_invalido_e_recusado(
    client_admin: APIClient, parametros: dict[str, str], campo: str
) -> None:
    resposta = client_admin.get(HISTORICO_URL, parametros)

    assert resposta.status_code == 400
    assert resposta.json()["error"]["code"] == "VALIDATION_ERROR"
    assert list(resposta.json()["error"]["details"]) == [campo]


def test_a_pagina_tambem_exige_a_permissao_antes_de_olhar_os_parametros(
    client: APIClient, client_diretor: APIClient
) -> None:
    casos: list[dict[str, str]] = [
        {"limite": "20"},
        {"limite": "0"},
        {"limite": "20", "antes": str(uuid.uuid7())},
    ]
    for parametros in casos:
        assert client.get(HISTORICO_URL, parametros).status_code == 401
        recusa = client_diretor.get(HISTORICO_URL, parametros)
        assert recusa.status_code == 403
        assert recusa.json()["error"]["code"] == "PERMISSION_DENIED"


def test_o_contrato_descreve_a_pagina_e_a_lista_de_antes_dela(client_admin: APIClient) -> None:
    contrato = client_admin.get("/api/v1/schema/", headers={"Accept": "application/json"}).json()
    operacao = contrato["paths"][HISTORICO_URL]["get"]

    assert {p["name"]: p.get("required", False) for p in operacao["parameters"]} == {
        "antes": False,
        "limite": False,
    }
    [ref] = operacao["responses"]["200"]["content"]["application/json"]["schema"].values()
    componentes = contrato["components"]["schemas"]
    historico = componentes[ref.rsplit("/", 1)[1]]
    assert historico["type"] == ["object", "array"]
    assert set(historico["required"]) == {"itens", "tem_mais"}
    da_pagina, da_lista = (
        componentes[itens["$ref"].rsplit("/", 1)[1]]["properties"].keys()
        for itens in (historico["properties"]["itens"]["items"], historico["items"])
    )
    assert da_pagina - da_lista == {"id"}
