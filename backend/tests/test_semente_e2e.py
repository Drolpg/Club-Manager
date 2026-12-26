"""A semente do ponta a ponta do app: só roda com a flag e num banco sem usuários (RNF-19).

Fica em `tests/` porque cruza vários módulos; o que ela cria é conferido pelas rotas da API.
"""

from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
from django.apps import apps
from django.utils import timezone
from rest_framework.test import APIClient

from scripts import semente_e2e
from tests import apoio

pytestmark = pytest.mark.django_db

SENHAS = {
    "a10e.admin": "trave-nublada-pinheiro-41",
    "a10e.aprovador": "escanteio-morno-girassol-72",
    "a10e.diretor": "lateral-azeda-cometa-93",
    "a10e.alvo": "zagueiro-lento-baobá-58",
}
VARIAVEIS = {
    "E2E_SENHA_ADMIN": SENHAS["a10e.admin"],
    "E2E_SENHA_APROVADOR": SENHAS["a10e.aprovador"],
    "E2E_SENHA_DIRETOR": SENHAS["a10e.diretor"],
    "E2E_SENHA_ALVO": SENHAS["a10e.alvo"],
}
AMBIENTE = {"SEMENTE_E2E": "1", **VARIAVEIS}
AGORA = datetime(2026, 3, 10, 15, 0, tzinfo=UTC)


def _linhas_por_tabela() -> dict[str, int]:
    return {m._meta.label: m._default_manager.count() for m in apps.get_models(include_auto_created=True)}


def _recusa_sem_gravar(ambiente: dict[str, str], capsys: pytest.CaptureFixture[str]) -> str:
    antes = _linhas_por_tabela()

    codigo = semente_e2e.main(ambiente)

    saida = capsys.readouterr()
    assert codigo != 0
    assert _linhas_por_tabela() == antes
    assert not [senha for senha in ambiente.values() if len(senha) > 1 and senha in saida.out + saida.err]
    return saida.err


@pytest.mark.parametrize("flag", [None, "", "0", "true"])
def test_recusa_sem_a_flag(flag: str | None, capsys: pytest.CaptureFixture[str]) -> None:
    ambiente = dict(VARIAVEIS) if flag is None else {**VARIAVEIS, "SEMENTE_E2E": flag}

    assert "SEMENTE_E2E" in _recusa_sem_gravar(ambiente, capsys)


@pytest.mark.parametrize("situacao", list(apoio.Situacao))
def test_recusa_com_qualquer_usuario_no_banco(
    situacao: apoio.Situacao, capsys: pytest.CaptureFixture[str]
) -> None:
    apoio.criar_diretor(situacao=situacao)

    assert "usuário" in _recusa_sem_gravar(AMBIENTE, capsys)


@pytest.mark.parametrize("variavel", list(VARIAVEIS))
@pytest.mark.parametrize("valor", [None, ""])
def test_recusa_sem_uma_das_senhas(
    variavel: str, valor: str | None, capsys: pytest.CaptureFixture[str]
) -> None:
    ambiente = {chave: v for chave, v in AMBIENTE.items() if chave != variavel}
    if valor is not None:
        ambiente[variavel] = valor

    assert variavel in _recusa_sem_gravar(ambiente, capsys)


def test_senha_recusada_pela_politica_desfaz_tudo(capsys: pytest.CaptureFixture[str]) -> None:
    # A conta do alvo é a última: as anteriores já teriam sido criadas sem a transação única.
    erro = _recusa_sem_gravar({**AMBIENTE, "E2E_SENHA_ALVO": "123"}, capsys)

    assert "VALIDATION_ERROR" in erro


@pytest.fixture
def relogio_fixo(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(timezone, "now", lambda: AGORA)


def _cliente(nome_de_usuario: str) -> APIClient:
    client = APIClient()
    apoio.entrar(client, nome_de_usuario, SENHAS[nome_de_usuario])
    return client


def _json(client: APIClient, rota: str) -> Any:
    resposta = client.get(f"/api/v1/{rota}")
    assert resposta.status_code == 200, resposta.content
    return resposta.json()


@pytest.mark.usefixtures("relogio_fixo")
def test_cria_contas_cobranca_solicitacao_e_notificacao(capsys: pytest.CaptureFixture[str]) -> None:
    assert semente_e2e.main(AMBIENTE) == 0

    saida = capsys.readouterr()
    assert not [senha for senha in SENHAS.values() if senha in saida.out + saida.err]

    usuarios = {u["nome_de_usuario"]: u for u in _json(_cliente("a10e.admin"), "acesso/usuarios/")}
    assert set(usuarios) == set(SENHAS)
    assert [nome for nome, u in usuarios.items() if u["papel"] == "ADMIN"] == ["a10e.admin"]
    assert {nome for nome, u in usuarios.items() if u["com_cargo"]} == {
        "a10e.aprovador",
        "a10e.diretor",
        "a10e.alvo",
    }

    (cobranca,) = _json(_cliente("a10e.diretor"), "financeiro/minhas-cobrancas/")["itens"]
    assert cobranca["situacao"] == "ABERTA"
    assert date.fromisoformat(cobranca["vencimento"]) == AGORA.date() + timedelta(days=30)

    aprovador = _cliente("a10e.aprovador")
    (solicitacao,) = _json(aprovador, "aprovacoes/fila/")
    assert solicitacao["tipo"] == "financeiro.gasto"
    assert solicitacao["solicitante"]["id"] == usuarios["a10e.diretor"]["id"]
    notificacoes = _json(aprovador, "notificacoes/")["itens"]
    assert [n["pede_acao"] for n in notificacoes if n["item_id"] == solicitacao["id"]] == [True]


def test_rodar_de_novo_e_recusado(capsys: pytest.CaptureFixture[str]) -> None:
    assert semente_e2e.main(AMBIENTE) == 0
    capsys.readouterr()

    _recusa_sem_gravar(AMBIENTE, capsys)
