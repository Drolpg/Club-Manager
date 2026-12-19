"""Contrato do tipo discriminado e proporção dos gráficos do painel (RF-102, RF-103, RF-168, RNF-16, RNF-18).

As datas são fixas em 2026 para não depender do relógio da máquina; dinheiro permanece sempre em `Decimal`.
"""

import json
from decimal import Decimal
from typing import Any

import pytest
from drf_spectacular.generators import SchemaGenerator
from drf_spectacular.renderers import OpenApiJsonRenderer

from relatorios.domain.proporcao import TOTAL, repartir
from relatorios.tests.apoio_dashboard import FIN, Clube, cliente, local, no_instante

ROTA = "/api/v1/relatorios/dashboard/"
MARCO_2026 = local(2026, 3, 10)
ABRIL_2026 = local(2026, 4, 10)
MAIO_ESTORNO_2026 = local(2026, 5, 10)
MAIO_2026 = local(2026, 5, 15)


@pytest.fixture(scope="module")
def contrato() -> dict[str, Any]:
    # O gerador do drf-spectacular não tem tipo.
    schema = SchemaGenerator().get_schema(request=None, public=True)  # type: ignore[no-untyped-call]
    resultado: dict[str, Any] = json.loads(OpenApiJsonRenderer().render(schema, renderer_context={}))
    return resultado


def _resolver_campo(esquemas: dict[str, Any], campo: dict[str, Any]) -> dict[str, Any]:
    if "$ref" in campo:
        alvo: dict[str, Any] = esquemas[campo["$ref"].rsplit("/", 1)[1]]
        return alvo
    if "allOf" in campo and len(campo["allOf"]) == 1 and "$ref" in campo["allOf"][0]:
        alvo_all_of: dict[str, Any] = esquemas[campo["allOf"][0]["$ref"].rsplit("/", 1)[1]]
        return alvo_all_of
    return campo


def test_esquema_mapeia_completo_e_basico_no_discriminador(contrato: dict[str, Any]) -> None:
    esquemas = contrato["components"]["schemas"]
    discriminador = esquemas["Dashboard"]["discriminator"]

    assert discriminador["propertyName"] == "tipo"
    assert discriminador["mapping"] == {
        "COMPLETO": "#/components/schemas/DashboardCompleto",
        "BASICO": "#/components/schemas/DashboardBasico",
    }


@pytest.mark.parametrize(
    ("componente", "valor_esperado"),
    [
        ("DashboardCompleto", "COMPLETO"),
        ("DashboardBasico", "BASICO"),
    ],
)
def test_esquema_declara_enum_de_valor_unico_em_cada_tipo_de_painel(
    contrato: dict[str, Any], componente: str, valor_esperado: str
) -> None:
    esquemas = contrato["components"]["schemas"]
    campo_tipo = _resolver_campo(esquemas, esquemas[componente]["properties"]["tipo"])

    assert campo_tipo["type"] == "string"
    assert campo_tipo["enum"] == [valor_esperado]


# Função pura `repartir` (RNF-16): partes inteiras em milésimos, sem ponto flutuante.


@pytest.mark.parametrize(
    ("primeira", "segunda", "esperado"),
    [
        (Decimal("100.00"), Decimal("100.00"), (500, 500)),
        (Decimal("450.50"), Decimal("120.00"), (790, 210)),
        (Decimal("360.50"), Decimal("70.00"), (837, 163)),
        (Decimal("1.00"), Decimal("2.00"), (333, 667)),
        (Decimal("1.00"), Decimal("1999.00"), (1, 999)),
        (Decimal("0.01"), Decimal("100000.00"), (0, 1000)),
        (Decimal("100.00"), Decimal("0.00"), (1000, 0)),
        (Decimal("0.00"), Decimal("100.00"), (0, 1000)),
    ],
)
def test_repartir_calcula_milesimos_com_soma_mil(
    primeira: Decimal, segunda: Decimal, esperado: tuple[int, int]
) -> None:
    resultado = repartir(primeira, segunda)

    assert resultado == esperado
    assert resultado is not None
    assert sum(resultado) == TOTAL == 1000


@pytest.mark.parametrize(
    ("primeira", "segunda"),
    [
        (Decimal("0.00"), Decimal("0.00")),
        (Decimal("-1.00"), Decimal("100.00")),
        (Decimal("100.00"), Decimal("-1.00")),
        (Decimal("-10.00"), Decimal("-20.00")),
    ],
)
def test_repartir_devolve_none_sem_valor_ou_com_parte_negativa(primeira: Decimal, segunda: Decimal) -> None:
    assert repartir(primeira, segunda) is None


# Rota do dashboard: proporção do mês e de hoje (RF-102, RF-168, RNF-16).


@pytest.fixture
def clube(db: None) -> Clube:
    with no_instante(MAIO_2026):
        return Clube()


def _criar_motivo_de_estorno(clube: Clube) -> str:
    resposta = cliente(clube.admin).post(
        "/api/v1/aprovacoes/motivos/",
        {"tipo_de_decisao": "financeiro.estornar", "texto": "Lançamento indevido"},
        format="json",
    )
    assert resposta.status_code == 201, resposta.content
    return str(resposta.json()["id"])


def _estornar_entrada(clube: Clube, entrada_id: str, motivo_id: str) -> None:
    resposta = cliente(clube.admin).post(
        f"{FIN}entradas/{entrada_id}/estornar/",
        {"motivo_id": motivo_id, "justificativa": "Registro em duplicidade"},
        format="json",
    )
    assert resposta.status_code == 201, resposta.content


@pytest.mark.django_db
def test_rota_devolve_proporcao_do_mes_e_de_hoje_somando_mil(clube: Clube) -> None:
    with no_instante(ABRIL_2026):
        clube.entrada_validada("100.00", validada_em=ABRIL_2026)
    with no_instante(MAIO_2026):
        clube.cobranca_paga("100.00", validada_em=MAIO_2026)
        clube.cobranca_paga("50.50", validada_em=MAIO_2026)
        clube.entrada_validada("300.00", validada_em=MAIO_2026)
        clube.saida_liquidada("120.00", liquidada_em=MAIO_2026)
        clube.saida("70.00")

        corpo = cliente(clube.fin).get(ROTA).json()

    proporcao_mes = corpo["do_mes"]["proporcao"]
    proporcao_hoje = corpo["hoje"]["proporcao"]

    assert proporcao_mes == {"entradas": 790, "saidas": 210}
    assert proporcao_mes["entradas"] + proporcao_mes["saidas"] == 1000
    assert proporcao_hoje == {"saldo_livre": 837, "comprometido": 163}
    assert proporcao_hoje["saldo_livre"] + proporcao_hoje["comprometido"] == 1000


@pytest.mark.django_db
def test_rota_devolve_proporcao_nula_sem_movimento_no_mes_e_em_hoje(clube: Clube) -> None:
    with no_instante(MAIO_2026):
        corpo = cliente(clube.fin).get(ROTA).json()

    assert corpo["do_mes"]["proporcao"] is None
    assert corpo["hoje"]["proporcao"] is None


@pytest.mark.django_db
def test_rota_devolve_barra_inteira_com_so_entradas_e_comprometido_zero(clube: Clube) -> None:
    with no_instante(MAIO_2026):
        clube.entrada_validada("250.00", validada_em=MAIO_2026)
        corpo = cliente(clube.fin).get(ROTA).json()

    assert corpo["do_mes"]["proporcao"] == {"entradas": 1000, "saidas": 0}
    assert corpo["hoje"]["proporcao"] == {"saldo_livre": 1000, "comprometido": 0}


@pytest.mark.django_db
def test_rota_mantem_proporcao_do_mes_com_resultado_negativo_e_so_saidas(clube: Clube) -> None:
    with no_instante(MARCO_2026):
        clube.entrada_validada("500.00", validada_em=MARCO_2026)
    with no_instante(ABRIL_2026):
        clube.saida_liquidada("150.00", liquidada_em=ABRIL_2026)
    with no_instante(MAIO_2026):
        clube.cobranca_paga("100.00", validada_em=MAIO_2026)
        clube.saida_liquidada("300.00", liquidada_em=MAIO_2026)

        maio = cliente(clube.fin).get(ROTA).json()
        abril = cliente(clube.fin).get(ROTA, {"mes": "2026-04"}).json()

    assert maio["do_mes"]["resultado"] == "-200.00"
    assert maio["do_mes"]["proporcao"] == {"entradas": 250, "saidas": 750}
    assert abril["do_mes"]["proporcao"] == {"entradas": 0, "saidas": 1000}


@pytest.mark.django_db
def test_rota_devolve_proporcao_do_mes_nula_quando_estorno_negativa_entradas(clube: Clube) -> None:
    motivo_estorno = _criar_motivo_de_estorno(clube)
    with no_instante(ABRIL_2026):
        entrada_id = clube.entrada_validada("200.00", validada_em=ABRIL_2026)
    with no_instante(MAIO_ESTORNO_2026):
        _estornar_entrada(clube, entrada_id, motivo_estorno)
    with no_instante(MAIO_2026):
        corpo = cliente(clube.fin).get(ROTA).json()

    assert corpo["do_mes"]["entradas"] == "-200.00"
    assert corpo["do_mes"]["proporcao"] is None


@pytest.mark.django_db
def test_rota_devolve_proporcao_de_hoje_nula_com_saldo_livre_negativo(clube: Clube) -> None:
    with no_instante(MAIO_2026):
        clube.entrada_validada("100.00", validada_em=MAIO_2026)
        clube.saida("300.00")
        corpo = cliente(clube.fin).get(ROTA).json()

    assert corpo["hoje"]["saldo_livre"] == "-200.00"
    assert corpo["hoje"]["proporcao"] is None


@pytest.mark.django_db
def test_bloco_hoje_e_proporcao_nao_mudam_entre_dois_meses_diferentes(clube: Clube) -> None:
    with no_instante(ABRIL_2026):
        clube.saida_liquidada("200.00", liquidada_em=ABRIL_2026)
    with no_instante(MAIO_2026):
        clube.entrada_validada("600.00", validada_em=MAIO_2026)
        clube.saida("100.00")

        maio = cliente(clube.fin).get(ROTA).json()
        abril = cliente(clube.fin).get(ROTA, {"mes": "2026-04"}).json()

    assert abril["do_mes"]["saldo_acumulado"] == "-200.00"
    assert abril["do_mes"]["proporcao"] == {"entradas": 0, "saidas": 1000}
    assert maio["do_mes"]["proporcao"] == {"entradas": 1000, "saidas": 0}
    assert abril["hoje"] == maio["hoje"]
    assert abril["hoje"]["proporcao"] == {"saldo_livre": 750, "comprometido": 250}
