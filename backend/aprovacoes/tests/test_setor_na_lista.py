"""O setor do pedido na lista e na fila (RF-044, RF-122): vem do conteúdo, no campo que o tipo declara."""

from collections.abc import Iterator
from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from aprovacoes import public
from aprovacoes.tests.conftest import APROVAR_TESTE, SOLICITACOES, TipoDeTeste, com_cargo, enviada
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

FILA = "/api/v1/aprovacoes/fila/"
TIPO_COM_SETOR = "teste.com_setor"


def _preparar(conteudo: dict[str, Any], solicitante_id: Any) -> public.ConteudoPreparado:
    return public.ConteudoPreparado(conteudo=conteudo, valor=None, resumo="Pedido com setor")


@pytest.fixture
def tipo_com_setor(tipo_de_teste: TipoDeTeste) -> Iterator[None]:
    public.registrar_tipo(
        codigo=TIPO_COM_SETOR,
        nome="Pedido com setor",
        permissao_de_aprovar=APROVAR_TESTE,
        tem_valor=False,
        preparar=_preparar,
        ao_mudar=lambda mudanca: None,
        campo_do_setor="area",
    )
    try:
        yield
    finally:
        apoio.remover_tipo_de_solicitacao_de_teste(TIPO_COM_SETOR)


def _enviar(solicitante: Usuario, conteudo: dict[str, Any]) -> str:
    return str(public.enviar(tipo=TIPO_COM_SETOR, conteudo=conteudo, solicitante_id=solicitante.id))


def _itens(corpo: Any) -> list[dict[str, Any]]:
    itens: list[dict[str, Any]] = corpo if isinstance(corpo, list) else corpo["itens"]
    return itens


def _setores(usuario: Usuario, url: str) -> dict[str, Any]:
    resposta = apoio.cliente_de(usuario).get(url)
    assert resposta.status_code == 200, resposta.content
    return {item["id"]: item["setor_nome"] for item in _itens(resposta.json())}


@pytest.mark.parametrize("url", [FILA, SOLICITACOES])
def test_o_setor_vem_do_campo_que_o_tipo_declara(
    tipo_com_setor: None, aprovador: Usuario, diretor_com_cargo: Usuario, url: str
) -> None:
    com = _enviar(diretor_com_cargo, {"area": "Esportes"})
    vazio = _enviar(diretor_com_cargo, {"area": ""})
    sem = _enviar(diretor_com_cargo, {"setor_nome": "Outro campo"})
    de_outro_tipo = str(enviada(diretor_com_cargo).id)

    assert _setores(aprovador, url) == {com: "Esportes", vazio: None, sem: None, de_outro_tipo: None}


def test_o_setor_e_o_da_versao_atual(
    tipo_com_setor: None, aprovador: Usuario, diretor_com_cargo: Usuario
) -> None:
    pedido = _enviar(diretor_com_cargo, {"area": "Esportes"})
    client = apoio.cliente_de(diretor_com_cargo)
    assert client.post(f"{SOLICITACOES}{pedido}/retirar/", {}, format="json").status_code == 200
    reenvio = client.post(
        f"{SOLICITACOES}{pedido}/reenviar/", {"conteudo": {"area": "Social"}}, format="json"
    )
    assert reenvio.status_code == 200, reenvio.content

    assert _setores(aprovador, FILA) == {pedido: "Social"}


@pytest.mark.parametrize("url", [FILA, SOLICITACOES])
def test_quem_nao_le_gestao_nao_recebe_o_setor(
    tipo_com_setor: None, diretor_com_cargo: Usuario, url: str
) -> None:
    _enviar(diretor_com_cargo, {"area": "Esportes"})

    resposta = apoio.cliente_de(apoio.criar_diretor("sem.cargo")).get(url)

    assert resposta.status_code == 403
    assert "Esportes" not in resposta.content.decode()


@pytest.mark.parametrize("url", [FILA, SOLICITACOES])
def test_o_setor_nao_acrescenta_consulta_por_item(tipo_com_setor: None, aprovador: Usuario, url: str) -> None:
    solicitante = com_cargo("pede.muito")
    client = apoio.cliente_de(aprovador)

    def consultas(esperados: int) -> int:
        with CaptureQueriesContext(connection) as capturadas:
            itens = _itens(client.get(url).json())
        assert [item["setor_nome"] for item in itens] == ["Esportes"] * esperados
        return len(capturadas)

    _enviar(solicitante, {"area": "Esportes"})
    com_um = consultas(1)
    for _ in range(5):
        _enviar(solicitante, {"area": "Esportes"})

    assert consultas(6) == com_um
