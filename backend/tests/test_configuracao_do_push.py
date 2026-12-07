"""A conta de serviço do provedor de push só vem de variável de ambiente e é conferida na subida (ADR-024)."""

import json

import pytest
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

from config.settings import _conta_de_servico_do_fcm

VALIDA = {
    "type": "service_account",
    "project_id": "clube-dev",
    "client_email": "push@clube-dev.iam.gserviceaccount.com",
    "private_key": "conteudo-que-nao-pode-aparecer-na-mensagem",
}


def test_sem_a_variavel_o_push_nao_esta_configurado() -> None:
    assert _conta_de_servico_do_fcm("") is None
    assert _conta_de_servico_do_fcm("   ") is None


def test_a_conta_valida_e_lida_inteira() -> None:
    assert _conta_de_servico_do_fcm(json.dumps(VALIDA)) == VALIDA


@pytest.mark.parametrize(
    "conteudo",
    [
        "isto não é JSON " + VALIDA["private_key"],
        json.dumps({**VALIDA, "type": "authorized_user"}),
        json.dumps({chave: valor for chave, valor in VALIDA.items() if chave != "project_id"}),
        json.dumps({chave: valor for chave, valor in VALIDA.items() if chave != "private_key"}),
        json.dumps([VALIDA]),
    ],
)
def test_conta_invalida_para_a_subida_sem_repetir_o_conteudo(conteudo: str) -> None:
    with pytest.raises(ImproperlyConfigured) as erro:
        _conta_de_servico_do_fcm(conteudo)

    assert VALIDA["private_key"] not in str(erro.value)
    assert "FCM_CONTA_DE_SERVICO" in str(erro.value)


def test_nos_testes_o_push_nao_fala_com_o_google() -> None:
    assert settings.PROVEDOR_DE_PUSH is None
    assert settings.FCM_CONTA_DE_SERVICO is None
