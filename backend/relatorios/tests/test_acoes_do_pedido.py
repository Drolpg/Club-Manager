"""Ações disponíveis em cada pedido de relatório (RF-168, RNF-16, ADR-020, ADR-026).

As regras de decisão ficam puras no domínio (`acoes_do_pedido`) e as quatro rotas que devolvem um pedido
preenchem `acoes` consultando os tipos permitidos uma única vez por requisição.
"""

import uuid
from collections.abc import Iterator
from datetime import timedelta
from typing import Any
from unittest import mock

import pytest
from django.core.files.storage import default_storage
from rest_framework.test import APIClient

from relatorios import tipos
from relatorios.domain.pedido import AcaoDoPedido, SituacaoDoPedido, acoes_do_pedido
from relatorios.services import geracao, pedidos, rotina_diaria
from relatorios.tests import apoio_pedidos as apoio_de_pedidos
from relatorios.tests.apoio_pedidos import FALHA, TIPO, em, local
from tests import apoio
from tests.apoio import Usuario

BASE = "/api/v1/relatorios/"
PEDIDOS = f"{BASE}pedidos/"
AGORA = local(2026, 11, 20, 10, 0)
MES = {"mes": "2026-10"}


# Função pura `acoes_do_pedido` (RNF-16, ADR-026).


@pytest.mark.parametrize(
    ("situacao", "disponivel", "pode_gerar", "esperado"),
    [
        (SituacaoDoPedido.NA_FILA, False, True, []),
        (SituacaoDoPedido.GERANDO, False, True, []),
        (SituacaoDoPedido.PRONTO, True, True, [AcaoDoPedido.BAIXAR]),
        (SituacaoDoPedido.PRONTO, False, True, []),
        (SituacaoDoPedido.FALHOU, False, True, [AcaoDoPedido.PEDIR_DE_NOVO]),
        (SituacaoDoPedido.EXPIRADO, False, True, [AcaoDoPedido.PEDIR_DE_NOVO]),
        (SituacaoDoPedido.PRONTO, True, False, []),
        (SituacaoDoPedido.PRONTO, False, False, []),
        (SituacaoDoPedido.FALHOU, False, False, []),
        (SituacaoDoPedido.EXPIRADO, False, False, []),
        (SituacaoDoPedido.NA_FILA, False, False, []),
        (SituacaoDoPedido.GERANDO, False, False, []),
    ],
)
def test_acoes_do_pedido_nas_cinco_situacoes_disponibilidade_e_permissao(
    situacao: SituacaoDoPedido,
    disponivel: bool,
    pode_gerar: bool,
    esperado: list[AcaoDoPedido],
) -> None:
    assert acoes_do_pedido(situacao, disponivel=disponivel, pode_gerar=pode_gerar) == esperado


# Respostas HTTP com `acoes` (RF-168, ADR-020, ADR-026).


@pytest.fixture
def ambiente() -> Iterator[None]:
    with (
        apoio_de_pedidos.tipos_de_teste(),
        em(AGORA),
        mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()),
        mock.patch("relatorios.tasks.gerar_relatorio.delay"),
    ):
        yield
    try:
        nomes = default_storage.listdir("relatorios")[1]
    except FileNotFoundError:
        return
    for nome in nomes:
        default_storage.delete(f"relatorios/{nome}")


def _cliente(usuario: Usuario) -> APIClient:
    cliente = APIClient()
    cliente.force_authenticate(usuario)
    return cliente


@pytest.fixture
def gestor(db: None, diretor: Usuario) -> Usuario:
    apoio.dar_cargo(diretor)
    return diretor


def _pedir(usuario: Usuario, tipo: str = TIPO, formato: str = "PDF", parametros: Any = None) -> Any:
    corpo = {"tipo": tipo, "formato": formato, "parametros": MES if parametros is None else parametros}
    return _cliente(usuario).post(PEDIDOS, corpo, format="json")


@pytest.mark.django_db
def test_acoes_nas_quatro_respostas_de_pedido(ambiente: None, gestor: Usuario) -> None:
    criado = _pedir(gestor)
    assert criado.status_code == 202
    assert criado.json()["acoes"] == []
    pedido_id = criado.json()["id"]

    # Em geração: ainda sem ações.
    pedidos.iniciar_geracao(uuid.UUID(pedido_id))
    detalhe_gerando = _cliente(gestor).get(f"{PEDIDOS}{pedido_id}/")
    assert detalhe_gerando.status_code == 200
    assert detalhe_gerando.json()["situacao"] == "GERANDO"
    assert detalhe_gerando.json()["acoes"] == []

    # Pronto e disponível: só `baixar`.
    falhou_id = _pedir(gestor, tipo=FALHA).json()["id"]
    geracao.gerar(falhou_id)

    pronto_id = _pedir(gestor).json()["id"]
    geracao.gerar(pronto_id)
    detalhe_pronto = _cliente(gestor).get(f"{PEDIDOS}{pronto_id}/")
    assert detalhe_pronto.json()["acoes"] == ["baixar"]

    # Lista: cada item traz suas ações conforme situação e disponibilidade.
    lista = {item["id"]: item for item in _cliente(gestor).get(PEDIDOS).json()["itens"]}
    assert lista[pedido_id]["acoes"] == []
    assert lista[pronto_id]["acoes"] == ["baixar"]
    assert lista[falhou_id]["acoes"] == ["pedir_de_novo"]

    # Repetir: o pedido novo entra na fila sem ações.
    repetido = _cliente(gestor).post(f"{PEDIDOS}{falhou_id}/repetir/")
    assert repetido.status_code == 202
    assert repetido.json()["situacao"] == "NA_FILA"
    assert repetido.json()["acoes"] == []


@pytest.mark.django_db
def test_pedido_pronto_vencido_antes_da_rotina_fica_sem_acoes_e_expirado_permite_pedir_de_novo(
    ambiente: None, gestor: Usuario
) -> None:
    pedido_id = _pedir(gestor).json()["id"]
    geracao.gerar(pedido_id)

    # Passou dos 7 dias, mas a rotina diária ainda não rodou: segue PRONTO, indisponível e sem ações.
    depois_do_prazo = AGORA + timedelta(days=8)
    with em(depois_do_prazo):
        antes_da_rotina = _cliente(gestor).get(f"{PEDIDOS}{pedido_id}/").json()
        assert (antes_da_rotina["situacao"], antes_da_rotina["disponivel"]) == ("PRONTO", False)
        assert antes_da_rotina["acoes"] == []

        rotina_diaria.executar(depois_do_prazo)
        depois_da_rotina = _cliente(gestor).get(f"{PEDIDOS}{pedido_id}/").json()
        assert (depois_da_rotina["situacao"], depois_da_rotina["disponivel"]) == ("EXPIRADO", False)
        assert depois_da_rotina["acoes"] == ["pedir_de_novo"]


@pytest.mark.django_db
def test_depois_de_perder_o_cargo_acoes_somem_do_clube_e_continuam_em_meus_dados(
    ambiente: None, gestor: Usuario, admin: Usuario
) -> None:
    pronto_clube = _pedir(gestor).json()["id"]
    geracao.gerar(pronto_clube)
    falhou_clube = _pedir(gestor, tipo=FALHA).json()["id"]
    geracao.gerar(falhou_clube)
    meus_dados = _pedir(gestor, tipo="MEUS_DADOS", formato="CSV", parametros={}).json()["id"]
    geracao.gerar(meus_dados)

    classificacao = f"/api/v1/permissoes/usuarios/{gestor.id}/classificacao/"
    sem_cargo: dict[str, Any] = {"cargo_id": None, "setor_ids": []}
    assert _cliente(admin).put(classificacao, sem_cargo, format="json").status_code == 200

    itens = {item["id"]: item for item in _cliente(gestor).get(PEDIDOS).json()["itens"]}
    assert itens[pronto_clube]["acoes"] == []
    assert itens[falhou_clube]["acoes"] == []
    assert itens[meus_dados]["acoes"] == ["baixar"]

    assert _cliente(gestor).get(f"{PEDIDOS}{pronto_clube}/").json()["acoes"] == []
    assert _cliente(gestor).get(f"{PEDIDOS}{meus_dados}/").json()["acoes"] == ["baixar"]


@pytest.mark.django_db
def test_tipo_removido_do_catalogo_devolve_acoes_vazias(ambiente: None, gestor: Usuario) -> None:
    pedido_id = _pedir(gestor).json()["id"]
    geracao.gerar(pedido_id)

    tipos.remover_tipo_de_relatorio(TIPO)
    detalhe = _cliente(gestor).get(f"{PEDIDOS}{pedido_id}/").json()
    assert detalhe["acoes"] == []


@pytest.mark.django_db
def test_listar_pedidos_consulta_permissoes_dos_tipos_uma_unica_vez(ambiente: None, gestor: Usuario) -> None:
    for _ in range(3):
        pedido_id = _pedir(gestor).json()["id"]
        geracao.gerar(pedido_id)

    with mock.patch("relatorios.tipos.disponiveis_para", wraps=tipos.disponiveis_para) as espiao:
        resposta = _cliente(gestor).get(PEDIDOS)

    assert resposta.status_code == 200
    assert len(resposta.json()["itens"]) == 3
    assert espiao.call_count == 1
