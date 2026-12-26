"""Ações por item/concessão/detalhe e rota dedicada de acesso total em `permissoes` (RF-169, ADR-026).

Confere as funções puras, `acoes` em cargos, setores e concessões, `acoes` e `acesso_total` no detalhe do
usuário do admin, `POST permissoes/usuarios/{id}/acesso-total/`, a paridade completa com as rotas reais e a
permanência de `GET permissoes/minhas/` e de `cargo`/`setores` no detalhe sem alteração.
"""

import uuid
from datetime import UTC, datetime
from typing import Any
from unittest import mock

import pytest
from rest_framework.test import APIClient

from auditoria import public as auditoria
from kernel import events
from permissoes import public
from permissoes.catalogo import CONVITES_GERENCIAR
from permissoes.domain.autorizacao import (
    ACAO_CLASSIFICAR,
    ACAO_CONCEDER_ACESSO_TOTAL,
    ACAO_DESATIVAR,
    ACAO_REATIVAR,
    ACAO_RENOMEAR,
    ACAO_REVOGAR,
    ACAO_REVOGAR_ACESSO_TOTAL,
    acoes_da_concessao,
    acoes_do_detalhe,
    acoes_do_item,
)
from permissoes.domain.resolucao import ACESSO_TOTAL
from permissoes.models import Cargo, Concessao, Setor
from permissoes.services import cargos_e_setores, classificacao, concessoes
from tests import apoio
from tests.apoio import Situacao, Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/permissoes/"
AGORA = datetime(2026, 6, 15, 12, 0, tzinfo=UTC)


@pytest.mark.parametrize(
    ("ativo", "ator_ativo", "ator_admin", "esperado"),
    [
        (True, True, True, (ACAO_RENOMEAR, ACAO_DESATIVAR)),
        (False, True, True, (ACAO_RENOMEAR, ACAO_REATIVAR)),
        (True, True, False, ()),
        (False, True, False, ()),
        (True, False, True, ()),
        (False, False, True, ()),
    ],
)
def test_funcao_pura_acoes_do_item(
    ativo: bool, ator_ativo: bool, ator_admin: bool, esperado: tuple[str, ...]
) -> None:
    assert acoes_do_item(ativo=ativo, ator_ativo=ator_ativo, ator_admin=ator_admin) == esperado


@pytest.mark.parametrize(
    ("ativa", "ator_ativo", "ator_admin", "esperado"),
    [
        (True, True, True, (ACAO_REVOGAR,)),
        (False, True, True, ()),
        (True, True, False, ()),
        (True, False, True, ()),
    ],
)
def test_funcao_pura_acoes_da_concessao(
    ativa: bool, ator_ativo: bool, ator_admin: bool, esperado: tuple[str, ...]
) -> None:
    assert acoes_da_concessao(ativa=ativa, ator_ativo=ator_ativo, ator_admin=ator_admin) == esperado


@pytest.mark.parametrize(
    ("alvo_ativo", "tem_acesso_total", "ator_ativo", "ator_admin", "esperado"),
    [
        (True, False, True, True, (ACAO_CLASSIFICAR, ACAO_CONCEDER_ACESSO_TOTAL)),
        (True, True, True, True, (ACAO_CLASSIFICAR, ACAO_REVOGAR_ACESSO_TOTAL)),
        (False, False, True, True, (ACAO_CONCEDER_ACESSO_TOTAL,)),
        (False, True, True, True, (ACAO_REVOGAR_ACESSO_TOTAL,)),
        (True, False, True, False, ()),
        (True, True, False, True, ()),
    ],
)
def test_funcao_pura_acoes_do_detalhe(
    alvo_ativo: bool,
    tem_acesso_total: bool,
    ator_ativo: bool,
    ator_admin: bool,
    esperado: tuple[str, ...],
) -> None:
    assert (
        acoes_do_detalhe(
            alvo_ativo=alvo_ativo,
            tem_acesso_total=tem_acesso_total,
            ator_ativo=ator_ativo,
            ator_admin=ator_admin,
        )
        == esperado
    )


@pytest.mark.parametrize(("rota", "modelo"), [("cargos", Cargo), ("setores", Setor)])
def test_acoes_em_cargos_e_setores_por_estado_e_perfil(
    admin: Usuario,
    client_admin: APIClient,
    diretor: Usuario,
    rota: str,
    modelo: type[Cargo] | type[Setor],
) -> None:
    apoio.dar_cargo(diretor)
    client_com_cargo = apoio.cliente_de(diretor)

    criado = client_admin.post(f"{BASE}{rota}/", {"nome": "Item Novo"})
    assert criado.status_code == 201
    assert criado.json()["acoes"] == [ACAO_RENOMEAR, ACAO_DESATIVAR]
    item_id = criado.json()["id"]

    renomeado = client_admin.post(f"{BASE}{rota}/{item_id}/renomear/", {"nome": "Item Renomeado"})
    assert renomeado.status_code == 200
    assert renomeado.json()["acoes"] == [ACAO_RENOMEAR, ACAO_DESATIVAR]

    desativado = client_admin.post(f"{BASE}{rota}/{item_id}/desativar/")
    assert desativado.status_code == 200
    assert desativado.json()["ativo"] is False
    assert desativado.json()["acoes"] == [ACAO_RENOMEAR, ACAO_REATIVAR]

    lista_admin = {item["id"]: item for item in client_admin.get(f"{BASE}{rota}/").json()}
    assert lista_admin[item_id]["acoes"] == [ACAO_RENOMEAR, ACAO_REATIVAR]
    ativo_qualquer = next(item for item in lista_admin.values() if item["ativo"])
    assert ativo_qualquer["acoes"] == [ACAO_RENOMEAR, ACAO_DESATIVAR]

    lista_diretor = client_com_cargo.get(f"{BASE}{rota}/")
    assert lista_diretor.status_code == 200
    assert all(item["acoes"] == [] for item in lista_diretor.json())

    reativado = client_admin.post(f"{BASE}{rota}/{item_id}/reativar/")
    assert reativado.status_code == 200
    assert reativado.json()["ativo"] is True
    assert reativado.json()["acoes"] == [ACAO_RENOMEAR, ACAO_DESATIVAR]
    assert modelo.objects.get(pk=item_id).ativo is True


@pytest.mark.parametrize(("rota", "modelo"), [("cargos", Cargo), ("setores", Setor)])
def test_paridade_acoes_de_cargos_e_setores_e_recusa_quando_em_uso(
    admin: Usuario,
    client_admin: APIClient,
    diretor: Usuario,
    rota: str,
    modelo: type[Cargo] | type[Setor],
) -> None:
    # Paridade para itens livres (sem usuário ativo vinculado) nos dois estados.
    for estado_ativo in (True, False):
        for indice, acao in enumerate((ACAO_RENOMEAR, ACAO_DESATIVAR, ACAO_REATIVAR)):
            item = cargos_e_setores.criar(modelo, ator_id=admin.id, nome=f"Par {estado_ativo} {indice}")
            if not estado_ativo:
                cargos_e_setores.desativar(modelo, ator_id=admin.id, item_id=item.id)
            listado = next(i for i in client_admin.get(f"{BASE}{rota}/").json() if i["id"] == str(item.id))
            oferecida = acao in listado["acoes"]

            corpo = {"nome": f"Novo {estado_ativo} {indice}"} if acao == ACAO_RENOMEAR else None
            resposta = client_admin.post(f"{BASE}{rota}/{item.id}/{acao}/", corpo)

            if oferecida:
                assert resposta.status_code == 200, (rota, estado_ativo, acao, resposta.content)
            else:
                assert resposta.status_code == 422, (rota, estado_ativo, acao, resposta.content)

    # Item ativo em uso continua trazendo `desativar` em `acoes`; a recusa é regra de negócio do serviço.
    item_em_uso = cargos_e_setores.criar(modelo, ator_id=admin.id, nome="Em Uso")
    if modelo is Cargo:
        classificacao.classificar(admin.id, diretor.id, item_em_uso.id, [])
    else:
        cargo = Cargo.objects.get(nome="Diretor")
        classificacao.classificar(admin.id, diretor.id, cargo.id, [item_em_uso.id])

    listado = next(i for i in client_admin.get(f"{BASE}{rota}/").json() if i["id"] == str(item_em_uso.id))
    assert ACAO_DESATIVAR in listado["acoes"]

    recusa = client_admin.post(f"{BASE}{rota}/{item_em_uso.id}/desativar/")
    assert recusa.status_code == 422
    codigo_esperado = "CARGO_EM_USO" if modelo is Cargo else "SETOR_EM_USO"
    assert recusa.json()["error"]["code"] == codigo_esperado


def test_acoes_em_concessoes_e_paridade_com_revogacao(client_admin: APIClient, diretor: Usuario) -> None:
    with mock.patch("django.utils.timezone.now", return_value=AGORA):
        criada = client_admin.post(
            f"{BASE}concessoes/",
            {"permissao": CONVITES_GERENCIAR, "alvo_tipo": "USUARIO", "alvo_id": str(diretor.id)},
        )
        assert criada.status_code == 201
        assert criada.json()["acoes"] == [ACAO_REVOGAR]
        concessao_id = criada.json()["id"]

        repetida = client_admin.post(
            f"{BASE}concessoes/",
            {"permissao": CONVITES_GERENCIAR, "alvo_tipo": "USUARIO", "alvo_id": str(diretor.id)},
        )
        assert repetida.status_code == 200
        assert repetida.json()["acoes"] == [ACAO_REVOGAR]

        lista = client_admin.get(f"{BASE}concessoes/")
        assert lista.status_code == 200
        assert [c["acoes"] for c in lista.json()] == [[ACAO_REVOGAR]]

        revogada = client_admin.post(f"{BASE}concessoes/{concessao_id}/revogar/")
        assert revogada.status_code == 200
        assert revogada.json()["acoes"] == []

        # Paridade: concessão revogada não oferece `revogar` e a rota recusa com 422.
        segunda_revogacao = client_admin.post(f"{BASE}concessoes/{concessao_id}/revogar/")
        assert segunda_revogacao.status_code == 422
        assert segunda_revogacao.json()["error"]["code"] == "CONCESSAO_JA_REVOGADA"


def test_detalhe_do_admin_e_classificacao_trazem_acoes_e_acesso_total(
    admin: Usuario, client_admin: APIClient, diretor: Usuario
) -> None:
    cargo = Cargo.objects.get(nome="Tesoureiro")
    setor = Setor.objects.get(nome="Financeiro")

    inicial = client_admin.get(f"{BASE}usuarios/{diretor.id}/")
    assert inicial.status_code == 200
    corpo_inicial = inicial.json()
    assert corpo_inicial["acoes"] == [ACAO_CLASSIFICAR, ACAO_CONCEDER_ACESSO_TOTAL]
    assert corpo_inicial["acesso_total"] == {"concedido": False, "concessao_id": None}

    classificado = client_admin.put(
        f"{BASE}usuarios/{diretor.id}/classificacao/",
        {"cargo_id": str(cargo.id), "setor_ids": [str(setor.id)]},
        format="json",
    )
    assert classificado.status_code == 200
    corpo_classificado = classificado.json()
    assert corpo_classificado["acoes"] == [ACAO_CLASSIFICAR, ACAO_CONCEDER_ACESSO_TOTAL]
    assert corpo_classificado["acesso_total"] == {"concedido": False, "concessao_id": None}
    # `cargo` e `setores` continuam sem `acoes` aninhado.
    assert set(corpo_classificado["cargo"]) == {"id", "nome", "ativo"}
    assert [set(s) for s in corpo_classificado["setores"]] == [{"id", "nome", "ativo"}]

    inativo = apoio.criar_diretor("inativo.det", Situacao.INATIVO)
    detalhe_inativo = client_admin.get(f"{BASE}usuarios/{inativo.id}/").json()
    assert detalhe_inativo["acoes"] == [ACAO_CONCEDER_ACESSO_TOTAL]
    assert detalhe_inativo["acesso_total"] == {"concedido": False, "concessao_id": None}

    aguardando = apoio.criar_diretor("aguardando.det", Situacao.AGUARDANDO_VERIFICACAO)
    detalhe_aguardando = client_admin.get(f"{BASE}usuarios/{aguardando.id}/").json()
    assert detalhe_aguardando["acoes"] == [ACAO_CONCEDER_ACESSO_TOTAL]
    assert detalhe_aguardando["acesso_total"] == {"concedido": False, "concessao_id": None}


def test_post_acesso_total_cria_e_idempotente_audita_publica_evento_e_permite_revogar(
    admin: Usuario,
    client_admin: APIClient,
    diretor: Usuario,
    tratadores_de_eventos: None,
) -> None:
    events.unsubscribe_all_for_tests()
    recebidos: list[Any] = []
    events.subscribe(public.ConcessaoIndividualAlterada, recebidos.append)

    with mock.patch("django.utils.timezone.now", return_value=AGORA):
        criacao = client_admin.post(f"{BASE}usuarios/{diretor.id}/acesso-total/")
        assert criacao.status_code == 201
        corpo_criacao = criacao.json()
        concessao_id = corpo_criacao["acesso_total"]["concessao_id"]
        assert corpo_criacao["acesso_total"] == {"concedido": True, "concessao_id": concessao_id}
        assert concessao_id is not None
        assert corpo_criacao["acoes"] == [ACAO_CLASSIFICAR, ACAO_REVOGAR_ACESSO_TOTAL]
        assert Concessao.objects.filter(pk=concessao_id, permissao=ACESSO_TOTAL).exists()

        # Auditoria na mesma transação e evento de integração.
        historico = auditoria.historico_do_item("usuario", diretor.id)
        assert [(r.acao, r.ator_id, r.dados["permissao"]) for r in historico] == [
            ("PERMISSAO_CONCEDIDA", admin.id, ACESSO_TOTAL)
        ]
        assert recebidos == [
            public.ConcessaoIndividualAlterada(usuario_id=diretor.id, permissao=ACESSO_TOTAL, concedida=True)
        ]

        # Repetição idempotente: 200, sem nova concessão, sem nova auditoria nem evento (RF-022).
        repeticao = client_admin.post(f"{BASE}usuarios/{diretor.id}/acesso-total/")
        assert repeticao.status_code == 200
        assert repeticao.json()["acesso_total"] == {"concedido": True, "concessao_id": concessao_id}
        assert repeticao.json()["acoes"] == [ACAO_CLASSIFICAR, ACAO_REVOGAR_ACESSO_TOTAL]
        assert Concessao.objects.filter(permissao=ACESSO_TOTAL, usuario_id=diretor.id).count() == 1
        assert len(auditoria.historico_do_item("usuario", diretor.id)) == 1
        assert len(recebidos) == 1

        # Revogação pela rota de concessão existente atualiza o detalhe de volta.
        revogacao = client_admin.post(f"{BASE}concessoes/{concessao_id}/revogar/")
        assert revogacao.status_code == 200
        assert revogacao.json()["acoes"] == []

        depois = client_admin.get(f"{BASE}usuarios/{diretor.id}/").json()
        assert depois["acesso_total"] == {"concedido": False, "concessao_id": None}
        assert depois["acoes"] == [ACAO_CLASSIFICAR, ACAO_CONCEDER_ACESSO_TOTAL]


def test_post_acesso_total_404_para_inexistente_403_para_nao_admin_e_401_sem_sessao(
    client_admin: APIClient, diretor: Usuario
) -> None:
    inexistente = client_admin.post(f"{BASE}usuarios/{uuid.uuid4()}/acesso-total/")
    assert (inexistente.status_code, inexistente.json()["error"]["code"]) == (404, "NOT_FOUND")

    sem_cargo = apoio.criar_diretor("semcargo.acesso")
    com_cargo = apoio.criar_diretor("comcargo.acesso")
    apoio.dar_cargo(com_cargo)
    com_total = apoio.criar_diretor("comtotal.acesso")
    apoio.dar_cargo(com_total)
    apoio.conceder(com_total, ACESSO_TOTAL)

    for ator in (sem_cargo, com_cargo, com_total):
        resp = apoio.cliente_de(ator).post(f"{BASE}usuarios/{diretor.id}/acesso-total/")
        assert resp.status_code == 403, ator.nome_de_usuario

    assert APIClient().post(f"{BASE}usuarios/{diretor.id}/acesso-total/").status_code == 401


@pytest.mark.parametrize(
    ("caso", "situacao", "com_total"),
    [
        ("ativo_sem_total", Situacao.ATIVO, False),
        ("ativo_com_total", Situacao.ATIVO, True),
        ("inativo_sem_total", Situacao.INATIVO, False),
        ("inativo_com_total", Situacao.INATIVO, True),
        ("aguardando_sem_total", Situacao.AGUARDANDO_VERIFICACAO, False),
        ("aguardando_com_total", Situacao.AGUARDANDO_VERIFICACAO, True),
    ],
)
def test_paridade_acoes_do_detalhe_do_usuario(
    admin: Usuario,
    client_admin: APIClient,
    caso: str,
    situacao: Situacao,
    com_total: bool,
) -> None:
    alvo = apoio.criar_diretor(f"par.det.{caso}", situacao)
    if com_total:
        concessoes.conceder(admin.id, ACESSO_TOTAL, "USUARIO", alvo.id)

    detalhe = client_admin.get(f"{BASE}usuarios/{alvo.id}/").json()
    acoes = detalhe["acoes"]
    cargo = Cargo.objects.get(nome="Diretor")

    # Classificar: aceito só quando anunciado.
    resp_classificar = client_admin.put(
        f"{BASE}usuarios/{alvo.id}/classificacao/",
        {"cargo_id": str(cargo.id), "setor_ids": []},
        format="json",
    )
    if ACAO_CLASSIFICAR in acoes:
        assert resp_classificar.status_code == 200, (caso, resp_classificar.content)
    else:
        assert resp_classificar.status_code == 422, (caso, resp_classificar.content)
        assert resp_classificar.json()["error"]["code"] == "USUARIO_NAO_ESTA_ATIVO"

    # Acesso total: cria (201) só quando `conceder_acesso_total` está anunciado; revoga só quando
    # `revogar_acesso_total` está anunciado.
    if ACAO_CONCEDER_ACESSO_TOTAL in acoes:
        assert detalhe["acesso_total"] == {"concedido": False, "concessao_id": None}
        criada = client_admin.post(f"{BASE}usuarios/{alvo.id}/acesso-total/")
        assert criada.status_code == 201, (caso, criada.content)
    else:
        assert ACAO_REVOGAR_ACESSO_TOTAL in acoes
        concessao_id = detalhe["acesso_total"]["concessao_id"]
        assert detalhe["acesso_total"]["concedido"] is True
        assert concessao_id is not None
        repetida = client_admin.post(f"{BASE}usuarios/{alvo.id}/acesso-total/")
        assert repetida.status_code == 200, (caso, repetida.content)
        revogada = client_admin.post(f"{BASE}concessoes/{concessao_id}/revogar/")
        assert revogada.status_code == 200, (caso, revogada.content)


def test_minhas_e_cargo_setores_no_detalhe_nao_mudaram(
    admin: Usuario, client_admin: APIClient, diretor: Usuario, client_diretor: APIClient
) -> None:
    cargo = Cargo.objects.get(nome="Tesoureiro")
    setor = Setor.objects.get(nome="Financeiro")
    classificacao.classificar(admin.id, diretor.id, cargo.id, [setor.id])
    concessoes.conceder(admin.id, ACESSO_TOTAL, "USUARIO", diretor.id)

    minhas = client_diretor.get(f"{BASE}minhas/")
    assert minhas.status_code == 200
    corpo_minhas = minhas.json()
    assert set(corpo_minhas) == {"cargo", "setores", "permissoes"}
    assert "acoes" not in corpo_minhas
    assert "acesso_total" not in corpo_minhas
    assert set(corpo_minhas["cargo"]) == {"id", "nome", "ativo"}
    assert [set(s) for s in corpo_minhas["setores"]] == [{"id", "nome", "ativo"}]

    detalhe = client_admin.get(f"{BASE}usuarios/{diretor.id}/").json()
    assert set(detalhe["cargo"]) == {"id", "nome", "ativo"}
    assert [set(s) for s in detalhe["setores"]] == [{"id", "nome", "ativo"}]
