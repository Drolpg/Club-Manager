"""Ações gerais de eventos e a indicação do aprovador nas referências (ADR-026; RF-035; ADR-003).

`GET eventos/acoes/` devolve o que quem pergunta vê ou inicia, pelas mesmas conferências das rotas, e a
lista vazia a quem não lê a gestão. Em `GET eventos/referencias/`, a exigência da indicação e os elegíveis vêm
do motor de aprovações, e não de uma regra própria de `eventos`: os testes comparam com o envio real da
proposta. Nenhuma das duas leituras grava auditoria, e `aprovadores_eventos` (que o site usa) não muda.
"""

from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from eventos.domain.autorizacao import ACAO_PROPOR_EVENTO, ACAO_VER_EVENTOS
from eventos.tests.conftest import diretor, proposta
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/eventos/"
ACOES = f"{BASE}acoes/"
REFERENCIAS = f"{BASE}referencias/"
AUTO_APROVAR = "solicitacoes.auto_aprovar"


def _corpo(aprovador_indicado_id: str | None = None) -> dict[str, Any]:
    dados = proposta()
    dados["inicio"] = dados["inicio"].isoformat()
    dados["categoria_id"] = str(dados["categoria_id"])
    if aprovador_indicado_id is not None:
        dados["aprovador_indicado_id"] = aprovador_indicado_id
    return dados


def _sem_auditoria(cliente: APIClient, rota: str) -> Any:
    with CaptureQueriesContext(connection) as consultas:
        resposta = cliente.get(rota)
    inserts = [
        q["sql"]
        for q in consultas.captured_queries
        if q["sql"].lstrip().upper().startswith("INSERT") and "auditoria" in q["sql"]
    ]
    assert inserts == []
    return resposta


def _erro(resposta: Any) -> tuple[int, str]:
    return resposta.status_code, resposta.json()["error"]["code"]


def test_acoes_gerais_sao_o_mesmo_acesso_das_rotas_de_eventos() -> None:
    perfis = {
        "admin": apoio.criar_admin("adm.acoes"),
        "propoe": diretor("prop.acoes", "eventos.propor"),
        "com_cargo": diretor("cargo.acoes"),
        "sem_cargo": apoio.criar_diretor("solto.acoes"),
    }

    for nome, usuario in perfis.items():
        cliente = apoio.cliente_de(usuario)
        resposta = _sem_auditoria(cliente, ACOES)
        assert resposta.status_code == 200, (nome, resposta.content)
        acoes = resposta.json()["acoes"]
        lista = cliente.get(BASE).status_code
        assert (ACAO_VER_EVENTOS in acoes) is (lista == 200), nome
        envio = cliente.post(BASE, _corpo(), format="json").status_code
        assert (ACAO_PROPOR_EVENTO in acoes) is (envio not in (401, 403)), nome

    assert apoio.cliente_de(perfis["sem_cargo"]).get(ACOES).json() == {"acoes": []}
    anonimo = APIClient()
    assert anonimo.get(ACOES).status_code == 401
    assert anonimo.post(BASE, _corpo(), format="json").status_code in (401, 403)


@pytest.mark.parametrize(
    ("perfil", "permissoes_do_perfil"),
    [
        ("comum", ("eventos.propor",)),
        ("aprovador", ("eventos.propor", "eventos.aprovar")),
        ("auto", ("eventos.propor", "eventos.aprovar", AUTO_APROVAR)),
        ("admin", None),
    ],
)
def test_a_indicacao_das_referencias_e_a_que_o_envio_aplica(
    perfil: str, permissoes_do_perfil: tuple[str, ...] | None
) -> None:
    diretor("outro.aprovador", "eventos.aprovar")
    usuario: Usuario
    if permissoes_do_perfil is None:
        usuario = apoio.criar_admin("adm.indicacao")
    else:
        usuario = diretor(f"{perfil}.indicacao", *permissoes_do_perfil)
    cliente = apoio.cliente_de(usuario)

    resposta = _sem_auditoria(cliente, REFERENCIAS)
    assert resposta.status_code == 200, resposta.content
    dados = resposta.json()

    sem_indicado = cliente.post(BASE, _corpo(), format="json")
    if dados["precisa_indicar_aprovador"]:
        assert _erro(sem_indicado) == (422, "APROVADOR_NAO_INDICADO")
        elegiveis = dados["aprovadores_elegiveis"]
        assert elegiveis, "a indicação exigida precisa de ao menos um elegível neste cenário"
        assert all(set(pessoa) == {"id", "nome"} for pessoa in elegiveis)
        assert str(usuario.id) not in {p["id"] for p in elegiveis}
        aceito = cliente.post(BASE, _corpo(elegiveis[0]["id"]), format="json")
        assert aceito.status_code == 201, aceito.content
        proprio = cliente.post(BASE, _corpo(str(usuario.id)), format="json")
        assert _erro(proprio) == (422, "APROVADOR_INVALIDO")
    else:
        assert sem_indicado.status_code == 201, sem_indicado.content
        assert dados["aprovadores_elegiveis"] == []


def test_elegiveis_sao_quem_aprova_eventos_com_cargo_menos_o_proprio_usuario() -> None:
    aprovador = diretor("apr.exige", "eventos.propor", "eventos.aprovar")
    outro = diretor("outro.exige", "eventos.aprovar")
    sem_cargo_com_permissao = apoio.criar_diretor("solto.exige")
    apoio.conceder(sem_cargo_com_permissao, "eventos.aprovar")

    dados = _sem_auditoria(apoio.cliente_de(aprovador), REFERENCIAS).json()

    assert dados["precisa_indicar_aprovador"] is True
    ids = [p["id"] for p in dados["aprovadores_elegiveis"]]
    assert str(outro.id) in ids
    assert str(aprovador.id) not in ids
    assert str(sem_cargo_com_permissao.id) not in ids
    nomes = [p["nome"] for p in dados["aprovadores_elegiveis"]]
    assert nomes == sorted(nomes, key=str.lower)
    # A lista do site continua com quem aprova eventos e lê a gestão, inclusive o próprio usuário.
    do_site = {p["id"] for p in dados["aprovadores_eventos"]}
    assert {str(aprovador.id), str(outro.id)} <= do_site
    assert str(sem_cargo_com_permissao.id) not in do_site
