"""Ações gerais do financeiro e pessoas para escolha (ADR-026; RNF-12, RNF-16, RF-164).

Ambas as rotas são só de leitura, abertas a todo usuário ativo (por sessão ou token do aplicativo), sem
registrar auditoria e devolvendo lista vazia fora do escopo em vez de `403`.
"""

import uuid
from datetime import timedelta
from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from financeiro.domain.autorizacao import (
    ACAO_CRIAR_COBRANCA,
    ACAO_CRIAR_COBRANCAS_EM_LOTE,
    ACAO_CRIAR_RECORRENCIA,
    ACAO_CRIAR_SUSPENSAO,
    ACAO_GERENCIAR_CATEGORIAS,
    ACAO_GERENCIAR_CHAVES_PIX,
    ACAO_PEDIR_GASTO,
    ACAO_REGISTRAR_ENTRADA,
    ACAO_VER_COBRANCAS,
    ACAO_VER_ENTRADAS,
    ACAO_VER_LANCAMENTOS,
    ACAO_VER_RECORRENCIAS,
    ACAO_VER_SAIDAS,
    ACAO_VER_SUSPENSOES,
    PERM_COBRANCAS_CRIAR,
    PERM_COBRANCAS_SUSPENDER,
    PERM_ENTRADAS_REGISTRAR,
    PERM_PAGAMENTOS_VALIDAR,
    FinalidadePessoa,
    acoes_gerais_financeiro,
    acoes_recorrencia_disponiveis,
    acoes_suspensao_disponiveis,
    pode_escolher_pessoas,
)
from financeiro.models import Cobranca
from financeiro.tests.conftest import (
    BASE_FIN,
    client,
    conceder_permissoes,
    criar_cobranca,
    garantir_categoria,
    garantir_chave_pix,
    garantir_motivo,
    hoje_local,
    novo_diretor,
)
from tests.apoio import SENHA, Situacao, Usuario, dar_cargo

pytestmark = pytest.mark.django_db

ACOES = f"{BASE_FIN}acoes/"
PESSOAS = f"{BASE_FIN}pessoas/"
COBRANCAS = f"{BASE_FIN}cobrancas/"
LOTE = f"{BASE_FIN}cobrancas/lote/"
ENTRADAS = f"{BASE_FIN}entradas/"
RECORRENCIAS = f"{BASE_FIN}recorrencias/"
SUSPENSOES = f"{BASE_FIN}suspensoes/"
SAIDAS = f"{BASE_FIN}saidas/"
LANCAMENTOS = f"{BASE_FIN}lancamentos/"

ACOES_LEITURA_GESTAO = [
    ACAO_VER_COBRANCAS,
    ACAO_VER_ENTRADAS,
    ACAO_VER_RECORRENCIAS,
    ACAO_VER_SUSPENSOES,
    ACAO_VER_SAIDAS,
    ACAO_VER_LANCAMENTOS,
    ACAO_PEDIR_GASTO,
]
ACOES_CRIAR_COBRANCAS = [
    ACAO_VER_COBRANCAS,
    ACAO_CRIAR_COBRANCA,
    ACAO_CRIAR_COBRANCAS_EM_LOTE,
    ACAO_VER_ENTRADAS,
    ACAO_VER_RECORRENCIAS,
    ACAO_CRIAR_RECORRENCIA,
    ACAO_VER_SUSPENSOES,
    ACAO_VER_SAIDAS,
    ACAO_VER_LANCAMENTOS,
    ACAO_PEDIR_GASTO,
]
TODAS_AS_ACOES = [
    ACAO_VER_COBRANCAS,
    ACAO_CRIAR_COBRANCA,
    ACAO_CRIAR_COBRANCAS_EM_LOTE,
    ACAO_VER_ENTRADAS,
    ACAO_REGISTRAR_ENTRADA,
    ACAO_VER_RECORRENCIAS,
    ACAO_CRIAR_RECORRENCIA,
    ACAO_VER_SUSPENSOES,
    ACAO_CRIAR_SUSPENSAO,
    ACAO_VER_SAIDAS,
    ACAO_VER_LANCAMENTOS,
    ACAO_PEDIR_GASTO,
]


def _cliente_do_app(usuario: Usuario) -> APIClient:
    resposta = APIClient().post(
        "/api/v1/acesso/app/sessao/",
        {
            "identificador": usuario.nome_de_usuario,
            "senha": SENHA,
            "aparelho": {"instalacao_id": str(uuid.uuid4()), "plataforma": "ANDROID", "modelo": "Pixel 8"},
        },
    )
    assert resposta.status_code == 200, resposta.content
    cliente = APIClient()
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {resposta.json()['token_de_acesso']}")
    return cliente


def _acoes(cliente: APIClient) -> Any:
    resposta = cliente.get(ACOES)
    assert resposta.status_code == 200, resposta.content
    return resposta.json()


def _pessoas(cliente: APIClient, finalidade: str) -> list[dict[str, Any]]:
    resposta = cliente.get(PESSOAS, {"finalidade": finalidade})
    assert resposta.status_code == 200, resposta.content
    dados: list[dict[str, Any]] = resposta.json()
    return dados


def _inserts_auditoria(consultas: CaptureQueriesContext) -> list[str]:
    return [
        consulta["sql"]
        for consulta in consultas.captured_queries
        if consulta["sql"].lstrip().upper().startswith("INSERT") and "auditoria" in consulta["sql"]
    ]


# --- Funções puras ---


def test_acoes_gerais_financeiro_tabela_pura() -> None:
    perms_criar = frozenset({PERM_COBRANCAS_CRIAR})
    perms_entrada = frozenset({PERM_ENTRADAS_REGISTRAR})
    perms_suspender = frozenset({PERM_COBRANCAS_SUSPENDER})
    perms_todas = perms_criar | perms_entrada | perms_suspender
    assert acoes_gerais_financeiro(ator_admin=True, ator_le_gestao=False, permissoes_ator=frozenset()) == (
        *TODAS_AS_ACOES,
        ACAO_GERENCIAR_CATEGORIAS,
        ACAO_GERENCIAR_CHAVES_PIX,
    )
    assert acoes_gerais_financeiro(
        ator_admin=False, ator_le_gestao=True, permissoes_ator=perms_todas
    ) == tuple(TODAS_AS_ACOES)
    assert acoes_gerais_financeiro(
        ator_admin=False, ator_le_gestao=True, permissoes_ator=perms_criar
    ) == tuple(ACOES_CRIAR_COBRANCAS)
    assert acoes_gerais_financeiro(ator_admin=False, ator_le_gestao=True, permissoes_ator=perms_entrada) == (
        *ACOES_LEITURA_GESTAO[:2],
        ACAO_REGISTRAR_ENTRADA,
        *ACOES_LEITURA_GESTAO[2:],
    )
    assert acoes_gerais_financeiro(
        ator_admin=False, ator_le_gestao=True, permissoes_ator=perms_suspender
    ) == (*ACOES_LEITURA_GESTAO[:4], ACAO_CRIAR_SUSPENSAO, *ACOES_LEITURA_GESTAO[4:])
    assert acoes_gerais_financeiro(
        ator_admin=False, ator_le_gestao=True, permissoes_ator=frozenset()
    ) == tuple(ACOES_LEITURA_GESTAO)
    assert acoes_gerais_financeiro(ator_admin=False, ator_le_gestao=False, permissoes_ator=perms_todas) == ()


def test_pode_escolher_pessoas_tabela_pura() -> None:
    perms_criar = frozenset({PERM_COBRANCAS_CRIAR})
    assert pode_escolher_pessoas(
        FinalidadePessoa.DEVEDOR,
        ator_admin=True,
        ator_le_gestao=False,
        permissoes_ator=frozenset(),
        tem_cobranca_propria_pagavel=False,
    )
    assert pode_escolher_pessoas(
        FinalidadePessoa.DEVEDOR,
        ator_admin=False,
        ator_le_gestao=True,
        permissoes_ator=perms_criar,
        tem_cobranca_propria_pagavel=False,
    )
    assert not pode_escolher_pessoas(
        FinalidadePessoa.DEVEDOR,
        ator_admin=False,
        ator_le_gestao=True,
        permissoes_ator=frozenset(),
        tem_cobranca_propria_pagavel=True,
    )
    assert not pode_escolher_pessoas(
        FinalidadePessoa.DEVEDOR,
        ator_admin=False,
        ator_le_gestao=False,
        permissoes_ator=perms_criar,
        tem_cobranca_propria_pagavel=True,
    )
    assert pode_escolher_pessoas(
        FinalidadePessoa.RECEBEDOR,
        ator_admin=False,
        ator_le_gestao=False,
        permissoes_ator=frozenset(),
        tem_cobranca_propria_pagavel=True,
    )
    assert not pode_escolher_pessoas(
        FinalidadePessoa.RECEBEDOR,
        ator_admin=True,
        ator_le_gestao=True,
        permissoes_ator=perms_criar,
        tem_cobranca_propria_pagavel=False,
    )
    perms_suspender = frozenset({PERM_COBRANCAS_SUSPENDER})
    assert pode_escolher_pessoas(
        FinalidadePessoa.SUSPENSAO,
        ator_admin=True,
        ator_le_gestao=False,
        permissoes_ator=frozenset(),
        tem_cobranca_propria_pagavel=False,
    )
    assert pode_escolher_pessoas(
        FinalidadePessoa.SUSPENSAO,
        ator_admin=False,
        ator_le_gestao=True,
        permissoes_ator=perms_suspender,
        tem_cobranca_propria_pagavel=False,
    )
    assert not pode_escolher_pessoas(
        FinalidadePessoa.SUSPENSAO,
        ator_admin=False,
        ator_le_gestao=True,
        permissoes_ator=perms_criar,
        tem_cobranca_propria_pagavel=True,
    )
    assert not pode_escolher_pessoas(
        FinalidadePessoa.SUSPENSAO,
        ator_admin=False,
        ator_le_gestao=False,
        permissoes_ator=perms_suspender,
        tem_cobranca_propria_pagavel=True,
    )


def test_acoes_recorrencia_e_suspensao_tabela_pura() -> None:
    perms_criar = frozenset({PERM_COBRANCAS_CRIAR})
    perms_suspender = frozenset({PERM_COBRANCAS_SUSPENDER})

    assert acoes_recorrencia_disponiveis(
        ativa=True, ator_admin=True, ator_le_gestao=False, permissoes_ator=frozenset()
    ) == ["editar", "desativar"]
    assert acoes_recorrencia_disponiveis(
        ativa=True, ator_admin=False, ator_le_gestao=True, permissoes_ator=perms_criar
    ) == ["editar", "desativar"]
    assert (
        acoes_recorrencia_disponiveis(
            ativa=True, ator_admin=False, ator_le_gestao=True, permissoes_ator=frozenset()
        )
        == []
    )
    assert (
        acoes_recorrencia_disponiveis(
            ativa=True, ator_admin=False, ator_le_gestao=False, permissoes_ator=perms_criar
        )
        == []
    )
    assert (
        acoes_recorrencia_disponiveis(
            ativa=False, ator_admin=True, ator_le_gestao=True, permissoes_ator=perms_criar
        )
        == []
    )

    assert acoes_suspensao_disponiveis(
        situacao="VIGENTE", ator_admin=True, ator_le_gestao=False, permissoes_ator=frozenset()
    ) == ["encerrar"]
    assert acoes_suspensao_disponiveis(
        situacao="VIGENTE", ator_admin=False, ator_le_gestao=True, permissoes_ator=perms_suspender
    ) == ["encerrar"]
    assert (
        acoes_suspensao_disponiveis(
            situacao="VIGENTE", ator_admin=False, ator_le_gestao=True, permissoes_ator=frozenset()
        )
        == []
    )
    assert (
        acoes_suspensao_disponiveis(
            situacao="VIGENTE", ator_admin=False, ator_le_gestao=False, permissoes_ator=perms_suspender
        )
        == []
    )
    assert (
        acoes_suspensao_disponiveis(
            situacao="ENCERRADA", ator_admin=True, ator_le_gestao=True, permissoes_ator=perms_suspender
        )
        == []
    )


# --- GET /api/v1/financeiro/acoes/ ---


def test_acoes_gerais_por_perfil_e_perda_de_cargo() -> None:
    admin = novo_diretor("adm", admin=True)
    emissor = novo_diretor("emi")
    conceder_permissoes(emissor, PERM_COBRANCAS_CRIAR)
    gestor = novo_diretor("ges")
    dar_cargo(gestor)
    sem_cargo = novo_diretor("sem")

    assert _acoes(client(admin)) == {
        "acoes": [*TODAS_AS_ACOES, ACAO_GERENCIAR_CATEGORIAS, ACAO_GERENCIAR_CHAVES_PIX]
    }
    assert _acoes(client(emissor)) == {"acoes": ACOES_CRIAR_COBRANCAS}
    assert _acoes(client(gestor)) == {"acoes": ACOES_LEITURA_GESTAO}
    assert _acoes(client(sem_cargo)) == {"acoes": []}

    completo = novo_diretor("com")
    conceder_permissoes(
        completo,
        PERM_COBRANCAS_CRIAR,
        PERM_ENTRADAS_REGISTRAR,
        PERM_COBRANCAS_SUSPENDER,
    )
    assert _acoes(client(completo)) == {"acoes": TODAS_AS_ACOES}

    retirada = client(admin).put(
        f"/api/v1/permissoes/usuarios/{emissor.id}/classificacao/",
        {"cargo_id": None, "setor_ids": []},
        format="json",
    )
    assert retirada.status_code == 200, retirada.content
    assert _acoes(client(emissor)) == {"acoes": []}


def test_acoes_gerais_sem_autenticacao_e_pelo_token_do_app() -> None:
    sem_login = APIClient().get(ACOES)
    assert sem_login.status_code == 401
    assert sem_login.json()["error"]["code"] == "NOT_AUTHENTICATED"

    emissor = novo_diretor("emt")
    conceder_permissoes(emissor, PERM_COBRANCAS_CRIAR)
    gestor = novo_diretor("get")
    dar_cargo(gestor)
    sem_cargo = novo_diretor("set")

    assert _acoes(_cliente_do_app(emissor)) == {"acoes": ACOES_CRIAR_COBRANCAS}
    assert _acoes(_cliente_do_app(gestor)) == {"acoes": ACOES_LEITURA_GESTAO}
    assert _acoes(_cliente_do_app(sem_cargo)) == {"acoes": []}


def test_paridade_acoes_gerais_com_rotas_de_cobrancas() -> None:
    admin = novo_diretor("padm", admin=True)
    emissor = novo_diretor("pemi")
    conceder_permissoes(emissor, PERM_COBRANCAS_CRIAR)
    gestor = novo_diretor("pges")
    dar_cargo(gestor)
    sem_cargo = novo_diretor("psem")

    for usuario in (admin, emissor, gestor, sem_cargo):
        cli = client(usuario)
        acoes = set(_acoes(cli)["acoes"])

        resp_lista = cli.get(COBRANCAS)
        assert resp_lista.status_code == (200 if ACAO_VER_COBRANCAS in acoes else 403)

        resp_criar = cli.post(COBRANCAS, {}, format="json")
        assert resp_criar.status_code == (400 if ACAO_CRIAR_COBRANCA in acoes else 403)

        resp_lote = cli.post(LOTE, {}, format="json")
        assert resp_lote.status_code == (400 if ACAO_CRIAR_COBRANCAS_EM_LOTE in acoes else 403)


def test_paridade_acoes_gerais_com_entradas_recorrencias_e_suspensoes() -> None:
    admin = novo_diretor("eradm", admin=True)
    registrador = novo_diretor("erreg")
    conceder_permissoes(registrador, PERM_ENTRADAS_REGISTRAR)
    criador = novo_diretor("ercri")
    conceder_permissoes(criador, PERM_COBRANCAS_CRIAR)
    suspensor = novo_diretor("ersus")
    conceder_permissoes(suspensor, PERM_COBRANCAS_SUSPENDER)
    gestor = novo_diretor("erges")
    dar_cargo(gestor)
    sem_cargo = novo_diretor("ersem")

    for usuario in (admin, registrador, criador, suspensor, gestor, sem_cargo):
        cli = client(usuario)
        acoes = set(_acoes(cli)["acoes"])

        assert cli.get(ENTRADAS).status_code == (200 if ACAO_VER_ENTRADAS in acoes else 403)
        assert cli.post(ENTRADAS, {}, format="json").status_code == (
            400 if ACAO_REGISTRAR_ENTRADA in acoes else 403
        )
        assert cli.get(RECORRENCIAS).status_code == (200 if ACAO_VER_RECORRENCIAS in acoes else 403)
        assert cli.post(RECORRENCIAS, {}, format="json").status_code == (
            400 if ACAO_CRIAR_RECORRENCIA in acoes else 403
        )
        assert cli.get(SUSPENSOES).status_code == (200 if ACAO_VER_SUSPENSOES in acoes else 403)
        assert cli.post(SUSPENSOES, {}, format="json").status_code == (
            400 if ACAO_CRIAR_SUSPENSAO in acoes else 403
        )


def test_paridade_acoes_gerais_com_saidas_e_lancamentos() -> None:
    admin = novo_diretor("sladm", admin=True)
    criador = novo_diretor("slcri")
    conceder_permissoes(criador, PERM_COBRANCAS_CRIAR)
    gestor = novo_diretor("slges")
    dar_cargo(gestor)
    sem_cargo = novo_diretor("slsem")

    for usuario in (admin, criador, gestor, sem_cargo):
        cli = client(usuario)
        acoes = set(_acoes(cli)["acoes"])
        assert cli.get(SAIDAS).status_code == (200 if ACAO_VER_SAIDAS in acoes else 403)
        assert cli.get(LANCAMENTOS).status_code == (200 if ACAO_VER_LANCAMENTOS in acoes else 403)

    assert ACAO_VER_SAIDAS in _acoes(_cliente_do_app(gestor))["acoes"]
    assert ACAO_VER_LANCAMENTOS not in _acoes(_cliente_do_app(sem_cargo))["acoes"]
    assert APIClient().get(SAIDAS).status_code == 401
    assert APIClient().get(LANCAMENTOS).status_code == 401


# --- GET /api/v1/financeiro/pessoas/ ---


def test_pessoas_finalidade_devedor_escopo_e_campos() -> None:
    admin = novo_diretor("dadm", admin=True)
    emissor = novo_diretor("demi")
    conceder_permissoes(emissor, PERM_COBRANCAS_CRIAR)
    gestor = novo_diretor("dges")
    dar_cargo(gestor)
    sem_cargo = novo_diretor("dsem")
    inativo = novo_diretor("dina", situacao=Situacao.INATIVO)
    pendente = novo_diretor("dpen", situacao=Situacao.AGUARDANDO_VERIFICACAO)

    esperados_ids = {str(admin.id), str(emissor.id), str(gestor.id), str(sem_cargo.id)}
    excluidos_ids = {str(inativo.id), str(pendente.id)}

    for quem in (admin, emissor):
        itens = _pessoas(client(quem), "devedor")
        assert [item["nome"] for item in itens] == sorted(item["nome"] for item in itens)
        assert all(set(item.keys()) == {"id", "nome"} for item in itens)
        ids = {item["id"] for item in itens}
        assert esperados_ids <= ids
        assert ids.isdisjoint(excluidos_ids)

    assert _pessoas(client(gestor), "devedor") == []
    assert _pessoas(client(sem_cargo), "devedor") == []


def test_pessoas_finalidade_suspensao_escopo_e_campos() -> None:
    admin = novo_diretor("sadm", admin=True)
    suspensor = novo_diretor("ssus")
    conceder_permissoes(suspensor, PERM_COBRANCAS_SUSPENDER)
    criador = novo_diretor("scri")
    conceder_permissoes(criador, PERM_COBRANCAS_CRIAR)
    gestor = novo_diretor("sges")
    dar_cargo(gestor)
    sem_cargo = novo_diretor("ssem")
    inativo = novo_diretor("sina", situacao=Situacao.INATIVO)
    pendente = novo_diretor("spen", situacao=Situacao.AGUARDANDO_VERIFICACAO)

    esperados_ids = {str(admin.id), str(suspensor.id), str(criador.id), str(gestor.id), str(sem_cargo.id)}
    excluidos_ids = {str(inativo.id), str(pendente.id)}

    for quem in (admin, suspensor):
        itens = _pessoas(client(quem), "suspensao")
        assert [item["nome"] for item in itens] == sorted(item["nome"] for item in itens)
        assert all(set(item.keys()) == {"id", "nome"} for item in itens)
        ids = {item["id"] for item in itens}
        assert esperados_ids <= ids
        assert ids.isdisjoint(excluidos_ids)

    assert _pessoas(client(criador), "suspensao") == []
    assert _pessoas(client(gestor), "suspensao") == []
    assert _pessoas(client(sem_cargo), "suspensao") == []


def test_pessoas_finalidade_recebedor_escopo_e_situacoes() -> None:
    admin = novo_diretor("radm", admin=True)
    cli_admin = client(admin)
    validador = novo_diretor("rval")
    conceder_permissoes(validador, PERM_PAGAMENTOS_VALIDAR)
    gestor = novo_diretor("rges")
    dar_cargo(gestor)
    outro_sem_cargo = novo_diretor("rosc")
    inativo = novo_diretor("rina", situacao=Situacao.INATIVO)
    devedor_sem_cobranca = novo_diretor("rdsc")
    devedor_aberta = novo_diretor("rdab")
    devedor_atrasada = novo_diretor("rdat")
    devedor_paga = novo_diretor("rdpg")
    devedor_em_validacao = novo_diretor("rdev")
    devedor_gestor = novo_diretor("rdgs")
    dar_cargo(devedor_gestor)

    cat_id = garantir_categoria(cli_admin)
    garantir_chave_pix(cli_admin)

    # Cobrança ABERTA
    criar_cobranca(cli_admin, devedor_id=devedor_aberta.id, categoria_id=cat_id)

    # Cobrança ATRASADA
    cob_atrasada = criar_cobranca(cli_admin, devedor_id=devedor_atrasada.id, categoria_id=cat_id)
    Cobranca.objects.filter(pk=cob_atrasada["id"]).update(situacao="ATRASADA")

    # Cobrança EM_VALIDACAO
    cob_em_val = criar_cobranca(cli_admin, devedor_id=devedor_em_validacao.id, categoria_id=cat_id)
    resp_pag = client(devedor_em_validacao).post(
        f"{COBRANCAS}{cob_em_val['id']}/pagamentos/",
        {"forma": "EM_MAO", "data_pagamento": hoje_local().isoformat(), "recebedor_id": str(gestor.id)},
        format="json",
    )
    assert resp_pag.status_code == 201, resp_pag.content

    # Cobrança PAGA
    cob_paga = criar_cobranca(
        cli_admin,
        devedor_id=devedor_paga.id,
        categoria_id=cat_id,
        vencimento=hoje_local() + timedelta(days=5),
    )
    resp_pag2 = client(devedor_paga).post(
        f"{COBRANCAS}{cob_paga['id']}/pagamentos/",
        {"forma": "EM_MAO", "data_pagamento": hoje_local().isoformat(), "recebedor_id": str(gestor.id)},
        format="json",
    )
    assert resp_pag2.status_code == 201, resp_pag2.content
    motivo_val = garantir_motivo(cli_admin, "financeiro.pagamento_validar")
    resp_val = client(validador).post(
        f"{COBRANCAS}{cob_paga['id']}/validar-pagamento/",
        {"motivo_id": motivo_val},
        format="json",
    )
    assert resp_val.status_code == 200, resp_val.content

    # Devedor gestor com cobrança ABERTA (não pode aparecer na própria lista de recebedores)
    criar_cobranca(cli_admin, devedor_id=devedor_gestor.id, categoria_id=cat_id)

    for devedor in (devedor_aberta, devedor_atrasada):
        itens = _pessoas(client(devedor), "recebedor")
        assert [item["nome"] for item in itens] == sorted(item["nome"] for item in itens)
        assert all(set(item.keys()) == {"id", "nome"} for item in itens)
        ids = {item["id"] for item in itens}
        assert {str(admin.id), str(validador.id), str(gestor.id), str(devedor_gestor.id)} <= ids
        assert str(devedor.id) not in ids
        assert str(outro_sem_cargo.id) not in ids
        assert str(inativo.id) not in ids

    itens_do_gestor = _pessoas(client(devedor_gestor), "recebedor")
    ids_do_gestor = {item["id"] for item in itens_do_gestor}
    assert str(devedor_gestor.id) not in ids_do_gestor
    assert {str(admin.id), str(validador.id), str(gestor.id)} <= ids_do_gestor

    for sem_pagavel in (devedor_sem_cobranca, devedor_paga, devedor_em_validacao):
        assert _pessoas(client(sem_pagavel), "recebedor") == []


def test_pessoas_validacao_autenticacao_e_token_do_app() -> None:
    sem_login = APIClient().get(PESSOAS, {"finalidade": "devedor"})
    assert sem_login.status_code == 401
    assert sem_login.json()["error"]["code"] == "NOT_AUTHENTICATED"

    admin = novo_diretor("vadm", admin=True)
    cli_admin = client(admin)
    sem_finalidade = cli_admin.get(PESSOAS)
    assert sem_finalidade.status_code == 400
    assert sem_finalidade.json()["error"]["code"] == "VALIDATION_ERROR"

    invalida = cli_admin.get(PESSOAS, {"finalidade": "qualquer"})
    assert invalida.status_code == 400
    assert invalida.json()["error"]["code"] == "VALIDATION_ERROR"

    assert _pessoas(_cliente_do_app(admin), "devedor") == _pessoas(cli_admin, "devedor")


def test_acoes_e_pessoas_nao_registram_auditoria() -> None:
    admin = novo_diretor("audm", admin=True)
    devedor = novo_diretor("aude")
    cli_admin = client(admin)
    cat_id = garantir_categoria(cli_admin)
    garantir_chave_pix(cli_admin)
    criar_cobranca(cli_admin, devedor_id=devedor.id, categoria_id=cat_id)

    with CaptureQueriesContext(connection) as consultas:
        assert cli_admin.get(ACOES).status_code == 200
        assert cli_admin.get(PESSOAS, {"finalidade": "devedor"}).status_code == 200
        assert cli_admin.get(PESSOAS, {"finalidade": "suspensao"}).status_code == 200
        assert client(devedor).get(PESSOAS, {"finalidade": "recebedor"}).status_code == 200

    assert _inserts_auditoria(consultas) == []


def test_acoes_recorrencia_e_suspensao_na_api_e_paridade() -> None:
    admin = novo_diretor("rsadm", admin=True)
    cli_admin = client(admin)
    criador = novo_diretor("rscri")
    conceder_permissoes(criador, PERM_COBRANCAS_CRIAR)
    suspensor = novo_diretor("rssus")
    conceder_permissoes(suspensor, PERM_COBRANCAS_SUSPENDER)
    gestor = novo_diretor("rsges")
    dar_cargo(gestor)
    alvo = novo_diretor("rsalv")

    cat_id = garantir_categoria(cli_admin)
    garantir_chave_pix(cli_admin)

    resp_rec = cli_admin.post(
        RECORRENCIAS,
        {
            "devedor_id": str(alvo.id),
            "categoria_id": cat_id,
            "descricao": "Mensalidade teste",
            "valor": "100.00",
            "periodicidade": "MENSAL",
            "dia_vencimento": 10,
        },
        format="json",
    )
    assert resp_rec.status_code == 201, resp_rec.content
    rec = resp_rec.json()
    assert rec["acoes"] == ["editar", "desativar"]

    resp_sus = cli_admin.post(
        SUSPENSOES,
        {
            "diretor_id": str(alvo.id),
            "recorrencia_id": rec["id"],
            "inicio": hoje_local().isoformat(),
            "justificativa": "Suspensao de teste",
        },
        format="json",
    )
    assert resp_sus.status_code == 201, resp_sus.content
    sus = resp_sus.json()
    assert sus["acoes"] == ["encerrar"]

    for usuario, esp_rec, esp_sus in (
        (admin, ["editar", "desativar"], ["encerrar"]),
        (criador, ["editar", "desativar"], []),
        (suspensor, [], ["encerrar"]),
        (gestor, [], []),
    ):
        cli = client(usuario)
        recs = cli.get(RECORRENCIAS).json()
        item_rec = next(item for item in recs if item["id"] == rec["id"])
        assert item_rec["acoes"] == esp_rec

        suss = cli.get(SUSPENSOES).json()
        item_sus = next(item for item in suss if item["id"] == sus["id"])
        assert item_sus["acoes"] == esp_sus

    resp_desativar_negado = client(gestor).post(f"{RECORRENCIAS}{rec['id']}/desativar/")
    assert resp_desativar_negado.status_code == 403
    resp_encerrar_negado = client(criador).post(f"{SUSPENSOES}{sus['id']}/encerrar/")
    assert resp_encerrar_negado.status_code == 403

    resp_desativar = client(criador).post(f"{RECORRENCIAS}{rec['id']}/desativar/")
    assert resp_desativar.status_code == 200, resp_desativar.content
    assert resp_desativar.json()["acoes"] == []

    recs_todas = client(criador).get(RECORRENCIAS, {"todas": "true"}).json()
    rec_inativa = next(item for item in recs_todas if item["id"] == rec["id"])
    assert rec_inativa["acoes"] == []

    resp_encerrar = client(suspensor).post(f"{SUSPENSOES}{sus['id']}/encerrar/")
    assert resp_encerrar.status_code == 200, resp_encerrar.content
    assert resp_encerrar.json()["acoes"] == []

    suss_todas = client(suspensor).get(SUSPENSOES, {"todas": "true"}).json()
    sus_encerrada = next(item for item in suss_todas if item["id"] == sus["id"])
    assert sus_encerrada["acoes"] == []
