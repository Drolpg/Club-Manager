"""Repetir um pedido de relatório no servidor (RF-168, RNF-16, RNF-18, ADR-020, ADR-026).

A conversão dos parâmetros guardados do fluxo de caixa de volta para `AAAA-MM` fica no servidor ao lado da
validação. A rota `POST /api/v1/relatorios/pedidos/{pedido_id}/repetir/` não confere a situação do pedido
original e reaproveita as mesmas conferências de permissão, limite, auditoria e agendamento de `pedir`.
"""

import json
import uuid
from collections.abc import Iterator
from datetime import timedelta
from typing import Any
from unittest import mock

import pytest
from django.core.files.storage import default_storage
from drf_spectacular.generators import SchemaGenerator
from drf_spectacular.renderers import OpenApiJsonRenderer
from rest_framework.test import APIClient

from auditoria import public as auditoria
from relatorios import tipos
from relatorios.domain.parametros import repetir_meses
from relatorios.models import PedidoDeRelatorio
from relatorios.services import geracao, pedidos, rotina_diaria
from relatorios.tests import apoio_pedidos as apoio_de_pedidos
from relatorios.tests.apoio_pedidos import FALHA, TIPO, em, local
from tests import apoio
from tests.apoio import Usuario

BASE = "/api/v1/relatorios/"
PEDIDOS = f"{BASE}pedidos/"
AGORA = local(2026, 11, 20, 10, 0)
MES = {"mes": "2026-10"}


# Função pura `repetir_meses` (RNF-16).


def test_repetir_meses_converte_datas_guardadas_para_ano_mes() -> None:
    guardados = {"de": "2026-08-01", "ate": "2026-11-30"}

    assert repetir_meses(guardados) == {"de": "2026-08", "ate": "2026-11"}


# Rota HTTP `POST /api/v1/relatorios/pedidos/{pedido_id}/repetir/`.


@pytest.fixture
def ambiente() -> Iterator[mock.MagicMock]:
    with (
        apoio_de_pedidos.tipos_de_teste(),
        em(AGORA),
        mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()),
        mock.patch("relatorios.tasks.gerar_relatorio.delay") as delay,
    ):
        yield delay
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


def _pedir(usuario: Usuario, tipo: str, formato: str, parametros: dict[str, Any]) -> Any:
    corpo = {"tipo": tipo, "formato": formato, "parametros": parametros}
    return _cliente(usuario).post(PEDIDOS, corpo, format="json")


def _codigo(resposta: Any) -> tuple[int, str]:
    return resposta.status_code, resposta.json()["error"]["code"]


@pytest.mark.django_db
def test_repetir_sem_sessao_e_401() -> None:
    resposta = APIClient().post(f"{PEDIDOS}01a00000-0000-7000-8000-000000000000/repetir/")

    assert _codigo(resposta) == (401, "NOT_AUTHENTICATED")


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("tipo", "formato", "parametros_iniciais", "parametros_esperados"),
    [
        (
            "EXTRATO",
            "PDF",
            {"mes": "2026-10"},
            {"de": "2026-10-01", "ate": "2026-10-31"},
        ),
        (
            "PRESTACAO_DE_CONTAS",
            "CSV",
            {"de": "2026-09-01", "ate": "2026-10-15", "so_pendentes": True},
            {"de": "2026-09-01", "ate": "2026-10-15", "so_pendentes": True},
        ),
        (
            "FLUXO_DE_CAIXA",
            "PDF",
            {"de": "2026-08", "ate": "2026-12"},
            {"de": "2026-08-01", "ate": "2026-12-31"},
        ),
        (
            "INADIMPLENCIA",
            "CSV",
            {},
            {},
        ),
    ],
)
def test_repetir_reproduz_as_quatro_formas_de_parametros_e_mantem_original_intacto(
    ambiente: mock.MagicMock,
    gestor: Usuario,
    tipo: str,
    formato: str,
    parametros_iniciais: dict[str, Any],
    parametros_esperados: dict[str, Any],
) -> None:
    criado = _pedir(gestor, tipo=tipo, formato=formato, parametros=parametros_iniciais)
    assert criado.status_code == 202, criado.content
    original_id = criado.json()["id"]
    original_uuid = uuid.UUID(original_id)
    pedidos.iniciar_geracao(original_uuid)
    pedidos.concluir(
        original_uuid,
        pedidos.Arquivo(
            chave="relatorios/teste.bin",
            nome="teste.bin",
            mime="application/octet-stream",
            tamanho=1,
        ),
    )
    rotina_diaria.executar(AGORA + timedelta(days=8))
    ambiente.reset_mock()

    resposta = _cliente(gestor).post(f"{PEDIDOS}{original_id}/repetir/")

    assert resposta.status_code == 202, resposta.content
    novo = resposta.json()
    assert novo["id"] != original_id
    assert novo["tipo"] == tipo
    assert novo["formato"] == formato
    assert novo["parametros"] == parametros_esperados
    assert novo["situacao"] == "NA_FILA"
    assert novo["acoes"] == []
    ambiente.assert_called_once_with(novo["id"])

    original = PedidoDeRelatorio.objects.get(id=original_id)
    assert original.situacao == "EXPIRADO"
    assert original.parametros == parametros_esperados


@pytest.mark.django_db
def test_repetir_nao_confere_a_situacao_do_pedido_original(ambiente: mock.MagicMock, gestor: Usuario) -> None:
    na_fila_id = _pedir(gestor, tipo=TIPO, formato="PDF", parametros=MES).json()["id"]

    repetido_de_na_fila = _cliente(gestor).post(f"{PEDIDOS}{na_fila_id}/repetir/")
    assert repetido_de_na_fila.status_code == 202
    assert repetido_de_na_fila.json()["id"] != na_fila_id

    geracao.gerar(na_fila_id)
    repetido_de_pronto = _cliente(gestor).post(f"{PEDIDOS}{na_fila_id}/repetir/")
    assert repetido_de_pronto.status_code == 202
    assert repetido_de_pronto.json()["id"] != na_fila_id


@pytest.mark.django_db
def test_repetir_pedido_de_outro_ou_inexistente_e_403_mesmo_para_admin(
    ambiente: mock.MagicMock, gestor: Usuario, admin: Usuario
) -> None:
    pedido_id = _pedir(gestor, tipo=TIPO, formato="PDF", parametros=MES).json()["id"]

    assert _codigo(_cliente(admin).post(f"{PEDIDOS}{pedido_id}/repetir/")) == (403, "PERMISSION_DENIED")
    inexistente = f"{PEDIDOS}01a00000-0000-7000-8000-000000000000/repetir/"
    assert _codigo(_cliente(gestor).post(inexistente)) == (403, "PERMISSION_DENIED")


@pytest.mark.django_db
def test_repetir_sem_cargo_recusa_relatorio_do_clube_e_aceita_meus_dados(
    ambiente: mock.MagicMock, gestor: Usuario, admin: Usuario
) -> None:
    do_clube_id = _pedir(gestor, tipo=FALHA, formato="PDF", parametros=MES).json()["id"]
    geracao.gerar(do_clube_id)
    meus_dados_id = _pedir(gestor, tipo="MEUS_DADOS", formato="CSV", parametros={}).json()["id"]
    geracao.gerar(meus_dados_id)

    classificacao = f"/api/v1/permissoes/usuarios/{gestor.id}/classificacao/"
    sem_cargo: dict[str, Any] = {"cargo_id": None, "setor_ids": []}
    assert _cliente(admin).put(classificacao, sem_cargo, format="json").status_code == 200

    assert _codigo(_cliente(gestor).post(f"{PEDIDOS}{do_clube_id}/repetir/")) == (403, "PERMISSION_DENIED")
    repetido_meus_dados = _cliente(gestor).post(f"{PEDIDOS}{meus_dados_id}/repetir/")
    assert repetido_meus_dados.status_code == 202
    assert repetido_meus_dados.json()["tipo"] == "MEUS_DADOS"


@pytest.mark.django_db
def test_repetir_com_tipo_fora_do_catalogo_e_400_em_tipo(ambiente: mock.MagicMock, gestor: Usuario) -> None:
    pedido_id = _pedir(gestor, tipo=FALHA, formato="PDF", parametros=MES).json()["id"]
    geracao.gerar(pedido_id)
    tipos.remover_tipo_de_relatorio(FALHA)

    resposta = _cliente(gestor).post(f"{PEDIDOS}{pedido_id}/repetir/")

    assert _codigo(resposta) == (400, "VALIDATION_ERROR")
    assert "tipo" in resposta.json()["error"]["details"]


@pytest.mark.django_db
def test_repetir_respeita_limite_de_tres_pedidos_em_andamento(
    ambiente: mock.MagicMock, gestor: Usuario
) -> None:
    falhou_id = _pedir(gestor, tipo=FALHA, formato="PDF", parametros=MES).json()["id"]
    geracao.gerar(falhou_id)
    for _ in range(3):
        assert _pedir(gestor, tipo=TIPO, formato="PDF", parametros=MES).status_code == 202
    ambiente.reset_mock()

    resposta = _cliente(gestor).post(f"{PEDIDOS}{falhou_id}/repetir/")

    assert _codigo(resposta) == (409, "PEDIDOS_EM_ANDAMENTO")
    ambiente.assert_not_called()


@pytest.mark.django_db
def test_repetir_registra_auditoria_para_o_pedido_novo(ambiente: mock.MagicMock, gestor: Usuario) -> None:
    falhou_id = _pedir(gestor, tipo=FALHA, formato="PDF", parametros=MES).json()["id"]
    geracao.gerar(falhou_id)

    resposta = _cliente(gestor).post(f"{PEDIDOS}{falhou_id}/repetir/")
    assert resposta.status_code == 202
    novo_id = resposta.json()["id"]

    [registro] = auditoria.historico_do_item("pedido_de_relatorio", novo_id)
    assert (registro.acao, registro.ator_id) == ("RELATORIO_PEDIDO", gestor.id)
    assert registro.dados == {
        "tipo": FALHA,
        "formato": "PDF",
        "parametros": {"de": "2026-10-01", "ate": "2026-10-31"},
    }


def test_rota_repetir_e_campo_acoes_estao_no_openapi() -> None:
    # O gerador do drf-spectacular não tem tipo.
    schema = SchemaGenerator().get_schema(request=None, public=True)  # type: ignore[no-untyped-call]
    contrato: dict[str, Any] = json.loads(OpenApiJsonRenderer().render(schema, renderer_context={}))

    caminho = f"{PEDIDOS}{{pedido_id}}/repetir/"
    assert caminho in contrato["paths"]
    operacao = contrato["paths"][caminho]["post"]
    assert "requestBody" not in operacao
    resposta_202 = operacao["responses"]["202"]["content"]["application/json"]["schema"]
    assert resposta_202 == {"$ref": "#/components/schemas/PedidoDeRelatorio"}

    esquema_pedido = contrato["components"]["schemas"]["PedidoDeRelatorio"]
    assert "acoes" in esquema_pedido["properties"]
    assert esquema_pedido["properties"]["acoes"]["type"] == "array"
    assert esquema_pedido["properties"]["acoes"]["items"]["type"] == "string"
