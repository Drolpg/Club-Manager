"""Campos `acoes`, `papel` e `com_cargo` nos usuários do admin e `acoes` nos convites (RF-169, ADR-026).

Confere as funções puras, as respostas HTTP, a paridade completa entre o que `acoes` anuncia e o que as rotas
de escrita aceitam ou recusam, e a ausência desses campos na sessão e no login do site e do app.
"""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any
from unittest import mock

import pytest
from rest_framework.test import APIClient

from acesso.domain.autorizacao import (
    ACAO_DESATIVAR,
    ACAO_REATIVAR,
    ACAO_REGENERAR_CONVITE,
    ACAO_REMOVER_ADMIN,
    ACAO_REVOGAR_CONVITE,
    ACAO_TORNAR_ADMIN,
    PAPEL_ADMIN,
    PAPEL_DIRETOR,
    acoes_do_convite,
    acoes_do_usuario,
    papel_do_usuario,
)
from acesso.domain.convite import SituacaoDoConvite
from acesso.models import Convite, Situacao, Usuario
from tests import apoio

pytestmark = pytest.mark.django_db

BASE = "/api/v1/acesso/"
USUARIOS = f"{BASE}usuarios/"
CONVITES = f"{BASE}convites/"
SESSAO_SITE = f"{BASE}sessao/"
SESSAO_APP = f"{BASE}app/sessao/"

AGORA = datetime(2026, 6, 15, 12, 0, tzinfo=UTC)

_ROTAS_DE_USUARIO: dict[str, str] = {
    ACAO_DESATIVAR: "desativar",
    ACAO_REATIVAR: "reativar",
    ACAO_TORNAR_ADMIN: "tornar-admin",
    ACAO_REMOVER_ADMIN: "remover-admin",
}

_APARELHO_FAKE: dict[str, str] = {
    "instalacao_id": str(uuid.UUID("019a0000-0000-7000-8000-000000000010")),
    "plataforma": "ANDROID",
    "modelo": "Pixel 9",
}


@pytest.mark.parametrize(
    ("situacao", "alvo_admin", "e_o_proprio", "esperado"),
    [
        (Situacao.ATIVO, True, True, ("corrigir_nome", "trocar_email")),
        (Situacao.ATIVO, False, False, (ACAO_DESATIVAR, ACAO_TORNAR_ADMIN, "corrigir_nome", "trocar_email")),
        (Situacao.ATIVO, True, False, (ACAO_DESATIVAR, ACAO_REMOVER_ADMIN, "corrigir_nome", "trocar_email")),
        (Situacao.INATIVO, False, False, (ACAO_REATIVAR, "corrigir_nome", "anonimizar")),
        (Situacao.INATIVO, True, False, (ACAO_REATIVAR, ACAO_REMOVER_ADMIN, "corrigir_nome", "anonimizar")),
        (Situacao.AGUARDANDO_VERIFICACAO, False, False, ("reenviar_verificacao", "excluir_cadastro")),
        (
            Situacao.AGUARDANDO_VERIFICACAO,
            True,
            False,
            (ACAO_REMOVER_ADMIN, "reenviar_verificacao", "excluir_cadastro"),
        ),
    ],
)
def test_funcao_pura_acoes_do_usuario(
    situacao: Situacao, alvo_admin: bool, e_o_proprio: bool, esperado: tuple[str, ...]
) -> None:
    assert (
        acoes_do_usuario(
            situacao=situacao.value,
            alvo_admin=alvo_admin,
            e_o_proprio=e_o_proprio,
            ator_ativo=True,
            ator_admin=True,
        )
        == esperado
    )


def test_funcao_pura_acoes_do_usuario_recusa_ator_sem_papel_de_admin_ativo() -> None:
    assert (
        acoes_do_usuario(
            situacao=Situacao.ATIVO.value,
            alvo_admin=False,
            e_o_proprio=False,
            ator_ativo=True,
            ator_admin=False,
        )
        == ()
    )
    assert (
        acoes_do_usuario(
            situacao=Situacao.ATIVO.value,
            alvo_admin=False,
            e_o_proprio=False,
            ator_ativo=False,
            ator_admin=True,
        )
        == ()
    )
    assert papel_do_usuario(True) == PAPEL_ADMIN
    assert papel_do_usuario(False) == PAPEL_DIRETOR


@pytest.mark.parametrize(
    ("situacao", "esperado"),
    [
        (SituacaoDoConvite.ATIVO, (ACAO_REGENERAR_CONVITE, ACAO_REVOGAR_CONVITE)),
        (SituacaoDoConvite.EXPIRADO, (ACAO_REGENERAR_CONVITE,)),
        (SituacaoDoConvite.USADO, ()),
        (SituacaoDoConvite.REVOGADO, ()),
    ],
)
def test_funcao_pura_acoes_do_convite(situacao: SituacaoDoConvite, esperado: tuple[str, ...]) -> None:
    assert acoes_do_convite(situacao) == esperado


def _criar_alvo(slug: str, situacao: Situacao, *, eh_admin: bool, com_cargo: bool = False) -> Usuario:
    alvo = apoio.criar_diretor(slug, situacao)
    if eh_admin:
        Usuario.objects.filter(pk=alvo.pk).update(admin=True)
        alvo.refresh_from_db()
    if com_cargo:
        apoio.dar_cargo(alvo)
    return alvo


def _item_da_lista(client_admin: APIClient, usuario_id: uuid.UUID) -> dict[str, Any]:
    resposta = client_admin.get(USUARIOS)
    assert resposta.status_code == 200
    for item in resposta.json():
        if item["id"] == str(usuario_id):
            return dict(item)
    raise AssertionError(f"Usuário {usuario_id} não encontrado na lista.")


def test_lista_de_usuarios_traz_acoes_papel_e_com_cargo(client_admin: APIClient, admin: Usuario) -> None:
    dir_ativo_cargo = _criar_alvo("d.ativo.cargo", Situacao.ATIVO, eh_admin=False, com_cargo=True)
    adm_ativo = _criar_alvo("a.ativo", Situacao.ATIVO, eh_admin=True)
    dir_inativo = _criar_alvo("d.inativo", Situacao.INATIVO, eh_admin=False)
    adm_inativo = _criar_alvo("a.inativo", Situacao.INATIVO, eh_admin=True)
    aguardando = _criar_alvo("d.aguardando", Situacao.AGUARDANDO_VERIFICACAO, eh_admin=False)

    por_id = {u["id"]: u for u in client_admin.get(USUARIOS).json()}

    assert por_id[str(admin.id)]["papel"] == PAPEL_ADMIN
    assert por_id[str(admin.id)]["com_cargo"] is False
    assert por_id[str(admin.id)]["acoes"] == ["corrigir_nome", "trocar_email"]

    assert por_id[str(dir_ativo_cargo.id)]["papel"] == PAPEL_DIRETOR
    assert por_id[str(dir_ativo_cargo.id)]["com_cargo"] is True
    assert por_id[str(dir_ativo_cargo.id)]["tem_cargo"] is True
    assert por_id[str(dir_ativo_cargo.id)]["acoes"] == [
        ACAO_DESATIVAR,
        ACAO_TORNAR_ADMIN,
        "corrigir_nome",
        "trocar_email",
    ]

    assert por_id[str(adm_ativo.id)]["papel"] == PAPEL_ADMIN
    assert por_id[str(adm_ativo.id)]["acoes"] == [
        ACAO_DESATIVAR,
        ACAO_REMOVER_ADMIN,
        "corrigir_nome",
        "trocar_email",
    ]

    assert por_id[str(dir_inativo.id)]["papel"] == PAPEL_DIRETOR
    assert por_id[str(dir_inativo.id)]["acoes"] == [ACAO_REATIVAR, "corrigir_nome", "anonimizar"]

    assert por_id[str(adm_inativo.id)]["papel"] == PAPEL_ADMIN
    assert por_id[str(adm_inativo.id)]["acoes"] == [
        ACAO_REATIVAR,
        ACAO_REMOVER_ADMIN,
        "corrigir_nome",
        "anonimizar",
    ]

    assert por_id[str(aguardando.id)]["papel"] == PAPEL_DIRETOR
    assert por_id[str(aguardando.id)]["acoes"] == ["reenviar_verificacao", "excluir_cadastro"]


@pytest.mark.parametrize(
    ("caso", "situacao", "eh_admin", "proprio"),
    [
        ("proprio_admin", Situacao.ATIVO, True, True),
        ("diretor_ativo", Situacao.ATIVO, False, False),
        ("admin_ativo", Situacao.ATIVO, True, False),
        ("diretor_inativo", Situacao.INATIVO, False, False),
        ("admin_inativo", Situacao.INATIVO, True, False),
        ("diretor_aguardando", Situacao.AGUARDANDO_VERIFICACAO, False, False),
        ("admin_aguardando", Situacao.AGUARDANDO_VERIFICACAO, True, False),
    ],
)
def test_paridade_acoes_do_usuario_entre_lista_e_rotas_de_escrita(
    client_admin: APIClient,
    admin: Usuario,
    caso: str,
    situacao: Situacao,
    eh_admin: bool,
    proprio: bool,
) -> None:
    for indice, (codigo, slug) in enumerate(_ROTAS_DE_USUARIO.items()):
        alvo = admin if proprio else _criar_alvo(f"par.{caso}.{indice}", situacao, eh_admin=eh_admin)
        item = _item_da_lista(client_admin, alvo.id)
        oferecida = codigo in item["acoes"]

        resposta = client_admin.post(f"{USUARIOS}{alvo.id}/{slug}/")

        if oferecida:
            assert resposta.status_code == 200, (caso, codigo, resposta.content)
            corpo = resposta.json()
            assert corpo["papel"] == (PAPEL_ADMIN if corpo["admin"] else PAPEL_DIRETOR)
            assert corpo["com_cargo"] is corpo["tem_cargo"]
            assert isinstance(corpo["acoes"], list)
            # A própria ação que acabou de mudar o estado não deve continuar igual para a mesma transição.
            assert codigo not in corpo["acoes"], (caso, codigo, corpo["acoes"])
        else:
            assert resposta.status_code == 422, (caso, codigo, resposta.content)


def test_respostas_de_convite_trazem_acoes_por_situacao_e_em_paridade(
    client_admin: APIClient, admin: Usuario
) -> None:
    with mock.patch("django.utils.timezone.now", return_value=AGORA):
        criado = client_admin.post(CONVITES)
        assert criado.status_code == 201
        assert criado.json()["situacao"] == "ATIVO"
        assert criado.json()["acoes"] == [ACAO_REGENERAR_CONVITE, ACAO_REVOGAR_CONVITE]
        ativo_id = criado.json()["id"]

        revogar_resp = client_admin.post(f"{CONVITES}{ativo_id}/revogar/")
        assert revogar_resp.status_code == 200
        assert revogar_resp.json()["situacao"] == "REVOGADO"
        assert revogar_resp.json()["acoes"] == []

        para_regenerar = client_admin.post(CONVITES).json()["id"]
        regenerado = client_admin.post(f"{CONVITES}{para_regenerar}/regenerar/")
        assert regenerado.status_code == 201
        assert regenerado.json()["situacao"] == "ATIVO"
        assert regenerado.json()["acoes"] == [ACAO_REGENERAR_CONVITE, ACAO_REVOGAR_CONVITE]

        usado_id = client_admin.post(CONVITES).json()["id"]
        convite_usado = Convite.objects.get(pk=usado_id)
        convite_usado.marcar_usado(usuario=admin, agora=AGORA)
        convite_usado.save()

        expirado_id = client_admin.post(CONVITES).json()["id"]

    # Avança 25h: o convite anterior vence; cria mais um ativo no novo instante.
    depois = AGORA + timedelta(hours=25)
    with mock.patch("django.utils.timezone.now", return_value=depois):
        ativo_atual_id = client_admin.post(CONVITES).json()["id"]
        por_id = {c["id"]: c for c in client_admin.get(CONVITES).json()}

        assert por_id[ativo_atual_id]["situacao"] == "ATIVO"
        assert por_id[ativo_atual_id]["acoes"] == [ACAO_REGENERAR_CONVITE, ACAO_REVOGAR_CONVITE]
        assert por_id[expirado_id]["situacao"] == "EXPIRADO"
        assert por_id[expirado_id]["acoes"] == [ACAO_REGENERAR_CONVITE]
        assert por_id[ativo_id]["situacao"] == "REVOGADO"
        assert por_id[ativo_id]["acoes"] == []
        assert por_id[usado_id]["situacao"] == "USADO"
        assert por_id[usado_id]["acoes"] == []

        # Paridade de ações de convite nas 4 situações.
        for situacao_alvo, convite_id in (
            ("ATIVO", ativo_atual_id),
            ("EXPIRADO", expirado_id),
            ("REVOGADO", ativo_id),
            ("USADO", usado_id),
        ):
            for acao in (ACAO_REGENERAR_CONVITE, ACAO_REVOGAR_CONVITE):
                # Cria um convite fresco no estado alvo para cada tentativa não interferir na próxima.
                if situacao_alvo == "ATIVO":
                    id_teste = client_admin.post(CONVITES).json()["id"]
                elif situacao_alvo == "EXPIRADO":
                    with mock.patch("django.utils.timezone.now", return_value=AGORA):
                        id_teste = client_admin.post(CONVITES).json()["id"]
                else:
                    id_teste = convite_id

                item = next(c for c in client_admin.get(CONVITES).json() if c["id"] == id_teste)
                oferecida = acao in item["acoes"]
                resp = client_admin.post(f"{CONVITES}{id_teste}/{acao}/")
                if oferecida:
                    esperado_status = 201 if acao == ACAO_REGENERAR_CONVITE else 200
                    assert resp.status_code == esperado_status, (situacao_alvo, acao, resp.content)
                    assert isinstance(resp.json()["acoes"], list)
                else:
                    assert resp.status_code == 422, (situacao_alvo, acao, resp.content)


def test_sessao_e_login_do_site_e_do_app_nao_ganham_os_campos_novos(admin: Usuario) -> None:
    campos_do_admin = {"acoes", "papel", "com_cargo", "verificar_ate"}

    site = APIClient()
    login_site = site.post(SESSAO_SITE, {"identificador": admin.nome_de_usuario, "senha": apoio.SENHA})
    assert login_site.status_code == 200
    assert campos_do_admin.isdisjoint(login_site.json()["usuario"])

    sessao_site = site.get(SESSAO_SITE)
    assert sessao_site.status_code == 200
    assert campos_do_admin.isdisjoint(sessao_site.json()["usuario"])

    app = APIClient()
    login_app = app.post(
        SESSAO_APP,
        {"identificador": admin.nome_de_usuario, "senha": apoio.SENHA, "aparelho": _APARELHO_FAKE},
        format="json",
    )
    assert login_app.status_code == 200
    assert campos_do_admin.isdisjoint(login_app.json()["usuario"])

    token = login_app.json()["token_de_acesso"]
    sessao_app = APIClient()
    sessao_app.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    atual_app = sessao_app.get(SESSAO_APP)
    assert atual_app.status_code == 200
    assert campos_do_admin.isdisjoint(atual_app.json()["usuario"])
