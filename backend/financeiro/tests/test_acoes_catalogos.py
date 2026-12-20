"""Ações gerais e por item dos catálogos de `financeiro` (RF-169, RN-003, RN-005, ADR-026).

Confere `gerenciar_categorias` e `gerenciar_chaves_pix` em `GET financeiro/acoes/`, `acoes` em categorias
financeiras (ativa/inativa) e chaves Pix (ativa padrão, ativa não padrão e inativa) para todos os perfis
incluindo acesso total, sem auditoria na leitura e com paridade total com as rotas de escrita.
"""

from typing import Any

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from financeiro.domain.autorizacao import (
    ACAO_GERENCIAR_CATEGORIAS,
    ACAO_GERENCIAR_CHAVES_PIX,
    PERM_COBRANCAS_CRIAR,
    PERM_COBRANCAS_SUSPENDER,
    PERM_ENTRADAS_REGISTRAR,
    acoes_categoria_disponiveis,
    acoes_chave_pix_disponiveis,
    acoes_gerais_financeiro,
)
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/financeiro/"
ACOES = f"{BASE}acoes/"
CATEGORIAS = f"{BASE}categorias/"
CHAVES_PIX = f"{BASE}chaves-pix/"


def _inserts_auditoria(consultas: CaptureQueriesContext) -> list[str]:
    return [
        q["sql"]
        for q in consultas.captured_queries
        if q["sql"].lstrip().upper().startswith("INSERT") and "auditoria" in q["sql"]
    ]


def _get_sem_auditoria(cliente: APIClient, url: str, params: dict[str, str] | None = None) -> Any:
    with CaptureQueriesContext(connection) as consultas:
        resposta = cliente.get(url, params or {})
    assert _inserts_auditoria(consultas) == []
    return resposta


def _perfis() -> dict[str, Usuario]:
    com_total = apoio.criar_diretor("total.cat.fin")
    apoio.dar_cargo(com_total)
    apoio.conceder(com_total, "acesso.total")

    com_perms = apoio.criar_diretor("perms.cat.fin")
    apoio.dar_cargo(com_perms)
    for perm in (PERM_COBRANCAS_CRIAR, PERM_ENTRADAS_REGISTRAR, PERM_COBRANCAS_SUSPENDER):
        apoio.conceder(com_perms, perm)

    com_cargo = apoio.criar_diretor("cargo.cat.fin")
    apoio.dar_cargo(com_cargo)

    sem_cargo = apoio.criar_diretor("solto.cat.fin")

    return {
        "admin": apoio.criar_admin("adm.cat.fin"),
        "com_total": com_total,
        "com_perms": com_perms,
        "com_cargo": com_cargo,
        "sem_cargo": sem_cargo,
    }


def _dados_chave(chave: str, *, padrao: bool = False) -> dict[str, Any]:
    return {
        "tipo": "EMAIL",
        "chave": chave,
        "nome_recebedor": "Clube Exemplo",
        "cidade": "Curitiba",
        "padrao": padrao,
    }


@pytest.mark.parametrize(
    ("ativa", "ator_admin", "esperado"),
    [
        (True, True, ["renomear", "desativar"]),
        (False, True, ["renomear", "reativar"]),
        (True, False, []),
        (False, False, []),
    ],
)
def test_funcao_pura_acoes_da_categoria_financeira(
    ativa: bool, ator_admin: bool, esperado: list[str]
) -> None:
    assert acoes_categoria_disponiveis(ativa=ativa, ator_admin=ator_admin) == esperado


@pytest.mark.parametrize(
    ("ativa", "padrao", "ator_admin", "esperado"),
    [
        (True, True, True, ["editar", "desativar"]),
        (True, False, True, ["editar", "marcar_padrao", "desativar"]),
        (False, False, True, ["editar", "reativar"]),
        (True, True, False, []),
        (True, False, False, []),
        (False, False, False, []),
    ],
)
def test_funcao_pura_acoes_da_chave_pix(
    ativa: bool, padrao: bool, ator_admin: bool, esperado: list[str]
) -> None:
    assert acoes_chave_pix_disponiveis(ativa=ativa, padrao=padrao, ator_admin=ator_admin) == esperado


def test_funcao_pura_acoes_gerais_inclui_catalogos_so_para_admin() -> None:
    todas_perms = frozenset({PERM_COBRANCAS_CRIAR, PERM_ENTRADAS_REGISTRAR, PERM_COBRANCAS_SUSPENDER})
    acoes_admin = acoes_gerais_financeiro(ator_admin=True, ator_le_gestao=False, permissoes_ator=frozenset())
    acoes_nao_admin = acoes_gerais_financeiro(
        ator_admin=False, ator_le_gestao=True, permissoes_ator=todas_perms
    )

    assert acoes_admin[-2:] == (ACAO_GERENCIAR_CATEGORIAS, ACAO_GERENCIAR_CHAVES_PIX)
    assert ACAO_GERENCIAR_CATEGORIAS not in acoes_nao_admin
    assert ACAO_GERENCIAR_CHAVES_PIX not in acoes_nao_admin


def test_anonimo_recebe_401_nos_catalogos_do_financeiro() -> None:
    anonimo = APIClient()

    assert anonimo.get(ACOES).status_code == 401
    assert anonimo.get(CATEGORIAS).status_code == 401
    assert anonimo.get(CHAVES_PIX).status_code == 401
    assert anonimo.post(CATEGORIAS, {"nome": "Teste", "natureza": "ENTRADA"}).status_code == 401
    assert anonimo.post(CHAVES_PIX, _dados_chave("pix.anon@clube.example")).status_code == 401


def test_paridade_acoes_gerais_catalogos_por_perfil_incluindo_acesso_total() -> None:
    perfis = _perfis()
    cli_admin = apoio.cliente_de(perfis["admin"])

    cat_id = cli_admin.post(
        CATEGORIAS, {"nome": "Cat Base Paridade", "natureza": "ENTRADA"}, format="json"
    ).json()["id"]
    chave_id = cli_admin.post(
        CHAVES_PIX, _dados_chave("pix.base@clube.example", padrao=False), format="json"
    ).json()["id"]

    for nome, usuario in perfis.items():
        cliente = apoio.cliente_de(usuario)
        acoes = _get_sem_auditoria(cliente, ACOES).json()["acoes"]
        esperado_admin = nome == "admin"

        assert (ACAO_GERENCIAR_CATEGORIAS in acoes) is esperado_admin, nome
        assert (ACAO_GERENCIAR_CHAVES_PIX in acoes) is esperado_admin, nome

        assert _get_sem_auditoria(cliente, CATEGORIAS, {"todas": "1"}).status_code == (
            200 if esperado_admin else 403
        ), nome
        assert _get_sem_auditoria(cliente, CHAVES_PIX, {"todas": "1"}).status_code == (
            200 if esperado_admin else 403
        ), nome

        assert cliente.post(
            CATEGORIAS, {"nome": f"Cat {nome}", "natureza": "SAIDA"}, format="json"
        ).status_code == (201 if esperado_admin else 403), nome
        assert cliente.post(
            CHAVES_PIX, _dados_chave(f"pix.{nome}@clube.example"), format="json"
        ).status_code == (201 if esperado_admin else 403), nome

        if not esperado_admin:
            for sufixo, corpo in (
                ("renomear", {"nome": "Novo Nome"}),
                ("desativar", None),
                ("reativar", None),
            ):
                assert (
                    cliente.post(f"{CATEGORIAS}{cat_id}/{sufixo}/", corpo, format="json").status_code == 403
                )
            for sufixo, corpo in (
                ("editar", _dados_chave("pix.tentativa@clube.example")),
                ("marcar-padrao", None),
                ("desativar", None),
                ("reativar", None),
            ):
                assert (
                    cliente.post(f"{CHAVES_PIX}{chave_id}/{sufixo}/", corpo, format="json").status_code == 403
                )


def test_acoes_e_paridade_em_categorias_financeiras() -> None:
    perfis = _perfis()
    cli_admin = apoio.cliente_de(perfis["admin"])

    criada = cli_admin.post(CATEGORIAS, {"nome": "Mensalidade Extra", "natureza": "ENTRADA"}, format="json")
    assert criada.status_code == 201, criada.content
    assert criada.json()["acoes"] == ["renomear", "desativar"]

    for nome in ("com_total", "com_perms", "com_cargo"):
        lista = _get_sem_auditoria(apoio.cliente_de(perfis[nome]), CATEGORIAS)
        assert lista.status_code == 200
        assert lista.json()
        assert all(item["acoes"] == [] for item in lista.json()), nome

    for estado_ativa in (True, False):
        for indice, acao in enumerate(("renomear", "desativar", "reativar")):
            item_resp = cli_admin.post(
                CATEGORIAS,
                {"nome": f"Cat Par {estado_ativa} {indice}", "natureza": "SAIDA"},
                format="json",
            )
            assert item_resp.status_code == 201, item_resp.content
            item_id = item_resp.json()["id"]
            if not estado_ativa:
                des = cli_admin.post(f"{CATEGORIAS}{item_id}/desativar/")
                assert des.status_code == 200
                assert des.json()["acoes"] == ["renomear", "reativar"]

            lista_admin = _get_sem_auditoria(cli_admin, CATEGORIAS, {"todas": "1"}).json()
            item = next(c for c in lista_admin if c["id"] == item_id)
            esperado_acoes = ["renomear", "desativar"] if estado_ativa else ["renomear", "reativar"]
            assert item["acoes"] == esperado_acoes

            oferecida = acao in item["acoes"]
            corpo = {"nome": f"Cat Ren {estado_ativa} {indice}"} if acao == "renomear" else None
            resp = cli_admin.post(f"{CATEGORIAS}{item_id}/{acao}/", corpo, format="json")

            if oferecida:
                assert resp.status_code == 200, (estado_ativa, acao, resp.content)
                if acao == "desativar":
                    assert resp.json()["ativa"] is False
                    assert resp.json()["acoes"] == ["renomear", "reativar"]
                elif acao == "reativar":
                    assert resp.json()["ativa"] is True
                    assert resp.json()["acoes"] == ["renomear", "desativar"]
                else:
                    assert resp.json()["acoes"] == esperado_acoes
            else:
                assert resp.status_code == 422, (estado_ativa, acao, resp.content)
                codigo = "JA_ESTA_ATIVO" if acao == "reativar" else "JA_ESTA_INATIVO"
                assert resp.json()["error"]["code"] == codigo


def test_acoes_e_paridade_em_chaves_pix_incluindo_padrao_e_inativa() -> None:
    perfis = _perfis()
    cli_admin = apoio.cliente_de(perfis["admin"])

    padrao = cli_admin.post(CHAVES_PIX, _dados_chave("pix.padrao@clube.example", padrao=True), format="json")
    assert padrao.status_code == 201, padrao.content
    assert padrao.json()["padrao"] is True
    assert padrao.json()["acoes"] == ["editar", "desativar"]
    padrao_id = padrao.json()["id"]

    secundaria = cli_admin.post(
        CHAVES_PIX,
        {
            "tipo": "ALEATORIA",
            "chave": "123e4567-e89b-12d3-a456-426614174000",
            "nome_recebedor": "Clube Exemplo",
            "cidade": "Curitiba",
            "padrao": False,
        },
        format="json",
    )
    assert secundaria.status_code == 201, secundaria.content
    assert secundaria.json()["acoes"] == ["editar", "marcar_padrao", "desativar"]
    secundaria_id = secundaria.json()["id"]

    inativa_criada = cli_admin.post(
        CHAVES_PIX, _dados_chave("pix.inativa@clube.example", padrao=False), format="json"
    )
    assert inativa_criada.status_code == 201
    inativa_id = inativa_criada.json()["id"]
    desativada = cli_admin.post(f"{CHAVES_PIX}{inativa_id}/desativar/")
    assert desativada.status_code == 200
    assert desativada.json()["acoes"] == ["editar", "reativar"]

    # Não admin com leitura de gestão (inclusive acesso total) vê ativas com `acoes: []`.
    for nome in ("com_total", "com_perms", "com_cargo"):
        lista = _get_sem_auditoria(apoio.cliente_de(perfis[nome]), CHAVES_PIX)
        assert lista.status_code == 200
        assert len(lista.json()) == 2
        assert all(item["acoes"] == [] for item in lista.json()), nome

    # Lista completa do admin confere os três estados.
    por_id = {c["id"]: c for c in _get_sem_auditoria(cli_admin, CHAVES_PIX, {"todas": "1"}).json()}
    assert por_id[padrao_id]["acoes"] == ["editar", "desativar"]
    assert por_id[secundaria_id]["acoes"] == ["editar", "marcar_padrao", "desativar"]
    assert por_id[inativa_id]["acoes"] == ["editar", "reativar"]

    # Paridade: inativa aceita editar/reativar e recusa marcar-padrao (CHAVE_PIX_INATIVA) e desativar.
    recusa_padrao = cli_admin.post(f"{CHAVES_PIX}{inativa_id}/marcar-padrao/")
    assert recusa_padrao.status_code == 422
    assert recusa_padrao.json()["error"]["code"] == "CHAVE_PIX_INATIVA"

    recusa_desativar = cli_admin.post(f"{CHAVES_PIX}{inativa_id}/desativar/")
    assert recusa_desativar.status_code == 422
    assert recusa_desativar.json()["error"]["code"] == "JA_ESTA_INATIVO"

    editada_inativa = cli_admin.post(
        f"{CHAVES_PIX}{inativa_id}/editar/",
        {
            "tipo": "EMAIL",
            "chave": "pix.inativa.editada@clube.example",
            "nome_recebedor": "Clube Editado",
            "cidade": "Curitiba",
        },
        format="json",
    )
    assert editada_inativa.status_code == 200
    assert editada_inativa.json()["acoes"] == ["editar", "reativar"]

    # Reativar volta ativa mas não padrão.
    reativada = cli_admin.post(f"{CHAVES_PIX}{inativa_id}/reativar/")
    assert reativada.status_code == 200
    assert reativada.json()["ativa"] is True
    assert reativada.json()["padrao"] is False
    assert reativada.json()["acoes"] == ["editar", "marcar_padrao", "desativar"]

    # Ativa recusa reativar (422 JA_ESTA_ATIVO).
    recusa_reativar = cli_admin.post(f"{CHAVES_PIX}{padrao_id}/reativar/")
    assert recusa_reativar.status_code == 422
    assert recusa_reativar.json()["error"]["code"] == "JA_ESTA_ATIVO"

    # Ativa não padrão pode ser marcada como padrão e editar.
    editada_ativa = cli_admin.post(
        f"{CHAVES_PIX}{secundaria_id}/editar/",
        {
            "tipo": "EMAIL",
            "chave": "pix.secundaria@clube.example",
            "nome_recebedor": "Clube Exemplo",
            "cidade": "Curitiba",
        },
        format="json",
    )
    assert editada_ativa.status_code == 200
    assert editada_ativa.json()["acoes"] == ["editar", "marcar_padrao", "desativar"]

    virou_padrao = cli_admin.post(f"{CHAVES_PIX}{secundaria_id}/marcar-padrao/")
    assert virou_padrao.status_code == 200
    assert virou_padrao.json()["padrao"] is True
    assert virou_padrao.json()["acoes"] == ["editar", "desativar"]

    # Desativar a chave padrão devolve `padrao=False`, `ativa=False` e `acoes=["editar", "reativar"]`.
    desativar_padrao = cli_admin.post(f"{CHAVES_PIX}{secundaria_id}/desativar/")
    assert desativar_padrao.status_code == 200
    assert desativar_padrao.json()["ativa"] is False
    assert desativar_padrao.json()["padrao"] is False
    assert desativar_padrao.json()["acoes"] == ["editar", "reativar"]
