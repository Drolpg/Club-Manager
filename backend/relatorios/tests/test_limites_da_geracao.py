"""Um pedido não prende o worker, que é um só: o período do fluxo de caixa e o tempo da tarefa têm limite."""

import logging
from collections.abc import Iterator
from datetime import date, timedelta
from typing import Any
from unittest import mock

import pytest
from celery.exceptions import SoftTimeLimitExceeded
from django.db import connection
from rest_framework.test import APIClient

from relatorios import tasks
from relatorios.domain.parametros import ParametroInvalido, meses
from relatorios.domain.pedido import LIMITE_GERANDO, SituacaoDoPedido
from relatorios.models import PedidoDeRelatorio
from relatorios.services import geracao
from relatorios.tests import apoio_pedidos
from relatorios.tests.apoio_pedidos import caixa, na_fila
from tests import apoio

HOJE = date(2026, 12, 31)


@pytest.mark.parametrize(
    ("de", "ate"), [("2022-01", "2026-12"), ("2026-12", "2031-11"), ("2026-12", "2026-12")]
)
def test_o_fluxo_de_caixa_aceita_ate_60_meses(de: str, ate: str) -> None:
    assert meses({"de": de, "ate": ate}, HOJE)["de"] == f"{de}-01"


@pytest.mark.parametrize(
    ("de", "ate"), [("2021-12", "2026-12"), ("2026-12", "2031-12"), ("2026-01", "2096-12")]
)
def test_o_fluxo_de_caixa_recusa_mais_de_60_meses(de: str, ate: str) -> None:
    with pytest.raises(ParametroInvalido) as recusa:
        meses({"de": de, "ate": ate}, HOJE)

    assert (recusa.value.campo, recusa.value.mensagem) == ("ate", "Escolha um período de até 60 meses.")


@pytest.mark.django_db
def test_o_pedido_com_o_ano_errado_e_recusado_e_nao_entra_na_fila() -> None:
    diretor = apoio.criar_diretor("limite.fluxo")
    apoio.dar_cargo(diretor)
    cliente = APIClient()
    cliente.force_authenticate(diretor)

    resposta = cliente.post(
        "/api/v1/relatorios/pedidos/",
        {"tipo": "FLUXO_DE_CAIXA", "formato": "PDF", "parametros": {"de": "2026-01", "ate": "2096-12"}},
        format="json",
    )

    assert resposta.status_code == 400, resposta.content
    assert resposta.json()["error"]["details"] == {"ate": ["Escolha um período de até 60 meses."]}
    assert not PedidoDeRelatorio.objects.exists()


def test_a_tarefa_tem_tempo_maximo_e_o_aviso_vem_antes_do_encerramento() -> None:
    """No primeiro limite a tarefa ainda grava a falha; no segundo, o worker encerra o processo."""
    aviso, encerramento = tasks.gerar_relatorio.soft_time_limit, tasks.gerar_relatorio.time_limit

    assert aviso == 10 * 60
    assert aviso < encerramento < LIMITE_GERANDO / timedelta(seconds=1)


@pytest.fixture
def _tipos() -> Iterator[None]:
    with apoio_pedidos.tipos_de_teste():
        yield


@pytest.mark.django_db(transaction=True)
@pytest.mark.usefixtures("_tipos")
def test_o_tempo_esgotado_no_meio_de_uma_consulta_vira_falha_com_aviso(
    caplog: pytest.LogCaptureFixture,
) -> None:
    """O sinal chega com a consulta em curso e deixa a conexão ocupada: a falha é gravada assim mesmo."""
    diretor = apoio.criar_diretor("limite.tempo")
    apoio.dar_cargo(diretor)
    pedido = na_fila(diretor)

    def esgotar(consulta: Any, *_args: Any, **_opcoes: Any) -> None:
        next(consulta)
        raise SoftTimeLimitExceeded

    def montar_devagar(*_args: Any) -> Any:
        with (
            connection.cursor() as cursor,
            mock.patch("psycopg.connection.waiting.wait", side_effect=esgotar),
        ):
            cursor.execute("SELECT pg_sleep(1)")

    with (
        mock.patch.object(geracao, "montar_documentos", side_effect=montar_devagar),
        caplog.at_level(logging.WARNING, logger="relatorios"),
    ):
        tasks.gerar_relatorio(str(pedido.id))

    pedido.refresh_from_db()
    assert (pedido.situacao, pedido.codigo_da_falha) == (SituacaoDoPedido.FALHOU, "TEMPO_ESGOTADO")
    [aviso] = caixa(diretor, "relatorios.falhou")
    assert aviso["titulo"] == "Não foi possível gerar o relatório"
    [linha] = [r for r in caplog.records if r.name == geracao.logger.name]
    assert linha.__dict__["erro"] == "SoftTimeLimitExceeded"
