"""Regras puras do push: limites do texto e do token, canal do Android e o destino de um envio pendente."""

from datetime import UTC, datetime, timedelta

import pytest

from notificacoes.domain import push, varredura
from notificacoes.domain.varredura import Canal, Decisao

AGORA = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)


@pytest.mark.parametrize(
    ("titulo", "texto", "esperado"),
    [
        ("Cobrança nova", "Você tem uma cobrança nova.", True),
        ("x" * 40, "y" * 100, True),
        ("x" * 41, "Texto", False),
        ("Título", "y" * 101, False),
        ("", "Texto", False),
        ("Título", "", False),
        (" Título", "Texto", False),
        ("Título", "Texto ", False),
        ("Título {nome}", "Texto", False),
        ("Título", "Texto com } solto", False),
    ],
)
def test_texto_do_push_curto_sem_parte_variavel(titulo: str, texto: str, esperado: bool) -> None:
    assert push.texto_valido(titulo, texto) is esperado


@pytest.mark.parametrize(
    ("token", "esperado"),
    [
        ("a", True),
        ("x" * 1024, True),
        ("x" * 1025, False),
        ("", False),
        ("fXy7:APA91bH-abc_DEF.123", True),
        ("com espaço", False),
        ("com\nquebra", False),
        ("acentuação", False),
        ("barra/no/meio", False),
    ],
)
def test_token_de_push_no_formato_que_o_provedor_entrega(token: str, esperado: bool) -> None:
    assert push.token_valido(token) is esperado


def test_o_canal_do_android_vem_do_pede_acao() -> None:
    assert push.canal_do_android(pede_acao=True) == "pedem_acao"
    assert push.canal_do_android(pede_acao=False) == "informativos"


def _decidir(idade: timedelta, *, canal: Canal, pede_acao: bool = False) -> Decisao:
    return varredura.decidir(agora=AGORA, criado_em=AGORA - idade, pede_acao=pede_acao, canal=canal)


@pytest.mark.parametrize("canal", [Canal.PUSH, Canal.EMAIL])
def test_pendente_recente_espera_a_tarefa(canal: Canal) -> None:
    assert _decidir(timedelta(minutes=30), canal=canal) is Decisao.ESPERAR
    assert _decidir(timedelta(minutes=30, seconds=1), canal=canal) is Decisao.REPOR


@pytest.mark.parametrize("canal", [Canal.PUSH, Canal.EMAIL])
def test_informativo_pendente_ha_um_dia_falha(canal: Canal) -> None:
    assert _decidir(timedelta(hours=24) - timedelta(seconds=1), canal=canal) is Decisao.REPOR
    assert _decidir(timedelta(hours=24), canal=canal) is Decisao.FALHAR


def test_o_push_do_que_pede_acao_tambem_falha_com_um_dia() -> None:
    assert _decidir(timedelta(hours=24), canal=Canal.PUSH, pede_acao=True) is Decisao.FALHAR


def test_o_email_do_que_pede_acao_nunca_falha_pelo_prazo() -> None:
    assert _decidir(timedelta(hours=24), canal=Canal.EMAIL, pede_acao=True) is Decisao.REPOR
    assert _decidir(timedelta(days=30), canal=Canal.EMAIL, pede_acao=True) is Decisao.REPOR
