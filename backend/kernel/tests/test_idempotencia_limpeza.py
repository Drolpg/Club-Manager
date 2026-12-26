"""A limpeza das chaves de idempotência vencidas, com mais de 48 horas (ADR-030, RNF-10)."""

import logging
import uuid
from datetime import UTC, datetime, timedelta
from unittest import mock

import pytest
from django.conf import settings
from django.utils import timezone

from kernel import idempotencia, tasks
from kernel.models import ChaveDeIdempotencia

AGORA = datetime(2026, 11, 20, 13, 0, tzinfo=UTC)


def _chave(idade: timedelta) -> uuid.UUID:
    linha = ChaveDeIdempotencia.objects.create(
        usuario_id=uuid.uuid4(),
        chave=uuid.uuid4(),
        rota="/api/v1/exemplo/",
        resumo="0" * 64,
        codigo=201,
        corpo='{"nome":"dado-pessoal-de-exemplo"}',
        criada_em=AGORA - idade,
    )
    return linha.id


@pytest.mark.django_db
def test_apaga_so_o_que_passou_de_48_horas_e_repetir_nao_muda_nada() -> None:
    _chave(timedelta(hours=48, seconds=1))
    _chave(timedelta(days=5))
    mantidas = {_chave(timedelta(0)), _chave(timedelta(hours=48))}

    assert idempotencia.apagar_vencidas(AGORA) == 2
    assert idempotencia.apagar_vencidas(AGORA) == 0
    assert set(ChaveDeIdempotencia.objects.values_list("id", flat=True)) == mantidas


@pytest.mark.django_db
def test_a_tarefa_apaga_as_vencidas_e_o_log_so_diz_quantas(caplog: pytest.LogCaptureFixture) -> None:
    _chave(timedelta(hours=49))

    with mock.patch.object(timezone, "now", return_value=AGORA), caplog.at_level(logging.DEBUG):
        assert tasks.apagar_chaves_vencidas() == 1

    assert "Chaves de idempotência apagadas: 1" in caplog.text
    assert "dado-pessoal-de-exemplo" not in caplog.text


@pytest.mark.django_db
def test_a_tarefa_executada_duas_vezes_nao_apaga_nada_a_mais() -> None:
    _chave(timedelta(hours=49))
    _chave(timedelta(days=5))
    mantidas = {_chave(timedelta(0)), _chave(timedelta(hours=47))}

    with mock.patch.object(timezone, "now", return_value=AGORA):
        assert tasks.apagar_chaves_vencidas() == 2
        assert tasks.apagar_chaves_vencidas() == 0

    assert set(ChaveDeIdempotencia.objects.values_list("id", flat=True)) == mantidas


def test_a_limpeza_roda_de_hora_em_hora() -> None:
    assert settings.CELERY_BEAT_SCHEDULE["kernel.apagar_chaves_vencidas"] == {
        "task": "kernel.apagar_chaves_vencidas",
        "schedule": 60 * 60,
    }
