"""Pedir gasto e a indicação do aprovador para o formulário do gasto (RF-035, RF-073; ADR-026, RNF-16).

`pedir_gasto` em `GET acoes/` e os campos `precisa_indicar_aprovador` e `aprovadores_elegiveis` de
`GET referencias-gastos/` são comparados com o que `POST gastos/` faz de verdade para cada perfil. A leitura
não grava auditoria, e `aprovadores_gastos` (que o site usa) não muda.
"""

from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from financeiro.domain.autorizacao import ACAO_PEDIR_GASTO, PERM_GASTOS_APROVAR
from financeiro.models import CategoriaFinanceira
from financeiro.tests.conftest import BASE_FIN, client, conceder_permissoes, erro, novo_diretor
from permissoes import public as permissoes
from tests.apoio import Usuario, conceder, criar_diretor

pytestmark = pytest.mark.django_db

ACOES = f"{BASE_FIN}acoes/"
REFERENCIAS = f"{BASE_FIN}referencias-gastos/"
GASTOS = f"{BASE_FIN}gastos/"
AUTO_APROVAR = "solicitacoes.auto_aprovar"


def _corpo(aprovador_indicado_id: str | None = None) -> dict[str, Any]:
    categoria = CategoriaFinanceira.objects.filter(natureza="SAIDA", ativa=True).order_by("nome").first()
    assert categoria is not None
    corpo: dict[str, Any] = {
        "descricao": "Bolas de treino",
        "categoria_id": str(categoria.id),
        "setor_id": str(permissoes.listar_setores_ativos()[0].id),
        "itens": [{"descricao": "Bola", "valor": "120.00"}],
    }
    if aprovador_indicado_id is not None:
        corpo["aprovador_indicado_id"] = aprovador_indicado_id
    return corpo


def _referencias(cliente: APIClient) -> dict[str, Any]:
    with CaptureQueriesContext(connection) as consultas:
        resposta = cliente.get(REFERENCIAS)
    assert resposta.status_code == 200, resposta.content
    inserts = [
        q["sql"]
        for q in consultas.captured_queries
        if q["sql"].lstrip().upper().startswith("INSERT") and "auditoria" in q["sql"]
    ]
    assert inserts == []
    dados: dict[str, Any] = resposta.json()
    return dados


def test_pedir_gasto_nas_acoes_e_o_mesmo_acesso_da_rota_de_gastos() -> None:
    admin = novo_diretor("adm_pg", admin=True)
    gestor = novo_diretor("ges_pg")
    conceder_permissoes(gestor)
    sem_cargo = criar_diretor("semcargo_pg")

    for usuario in (admin, gestor, sem_cargo):
        cliente = client(usuario)
        acoes = cliente.get(ACOES).json()["acoes"]
        status = cliente.post(GASTOS, {}, format="json").status_code
        assert (ACAO_PEDIR_GASTO in acoes) is (status not in (401, 403)), usuario.nome_de_usuario

    anonimo = APIClient()
    assert anonimo.get(ACOES).status_code == 401
    assert anonimo.post(GASTOS, {}, format="json").status_code == 401


@pytest.mark.parametrize(
    ("perfil", "permissoes_do_perfil"),
    [
        ("comum", ()),
        ("aprovador", (PERM_GASTOS_APROVAR,)),
        ("auto", (PERM_GASTOS_APROVAR, AUTO_APROVAR)),
        ("admin", None),
    ],
)
def test_a_indicacao_das_referencias_e_a_que_o_envio_aplica(
    perfil: str, permissoes_do_perfil: tuple[str, ...] | None
) -> None:
    outro_aprovador = novo_diretor("outro_ap")
    conceder_permissoes(outro_aprovador, PERM_GASTOS_APROVAR)
    usuario: Usuario
    if permissoes_do_perfil is None:
        usuario = novo_diretor("adm_ind", admin=True)
    else:
        usuario = novo_diretor(f"{perfil}_ind")
        conceder_permissoes(usuario, *permissoes_do_perfil)
    cliente = client(usuario)
    antes = {p["id"] for p in _referencias(cliente)["aprovadores_gastos"]}

    dados = _referencias(cliente)

    sem_indicado = cliente.post(GASTOS, _corpo(), format="json")
    if dados["precisa_indicar_aprovador"]:
        assert erro(sem_indicado) == (422, "APROVADOR_NAO_INDICADO")
        elegiveis = dados["aprovadores_elegiveis"]
        assert elegiveis, "a indicação exigida precisa de ao menos um elegível neste cenário"
        assert all(set(pessoa) == {"id", "nome"} for pessoa in elegiveis)
        assert str(usuario.id) not in {p["id"] for p in elegiveis}
        for pessoa in elegiveis:
            aceito = cliente.post(GASTOS, _corpo(pessoa["id"]), format="json")
            assert aceito.status_code == 201, aceito.content
        proprio = cliente.post(GASTOS, _corpo(str(usuario.id)), format="json")
        assert erro(proprio) == (422, "APROVADOR_INVALIDO")
    else:
        assert sem_indicado.status_code == 201, sem_indicado.content
        assert dados["aprovadores_elegiveis"] == []
    assert {p["id"] for p in dados["aprovadores_gastos"]} == antes


def test_quem_aprova_gastos_sem_auto_aprovacao_precisa_indicar() -> None:
    aprovador = novo_diretor("apr_exig")
    conceder_permissoes(aprovador, PERM_GASTOS_APROVAR)
    outro = novo_diretor("outro_exig")
    conceder_permissoes(outro, PERM_GASTOS_APROVAR)
    sem_cargo_com_permissao = criar_diretor("solto_exig")
    conceder(sem_cargo_com_permissao, PERM_GASTOS_APROVAR)

    dados = _referencias(client(aprovador))

    assert dados["precisa_indicar_aprovador"] is True
    ids = [p["id"] for p in dados["aprovadores_elegiveis"]]
    assert str(outro.id) in ids
    assert str(aprovador.id) not in ids
    assert str(sem_cargo_com_permissao.id) not in ids
    nomes = [p["nome"] for p in dados["aprovadores_elegiveis"]]
    assert nomes == sorted(nomes, key=str.lower)
