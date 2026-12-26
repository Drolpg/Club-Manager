"""Ações gerais de marca: `GET marca/acoes/` (RF-169, ADR-026).

Devolve o que quem pergunta pode administrar em `marca` agora (`gerenciar_marca`), pela mesma
conferência das rotas protegidas (`marca.gerenciar`, incluindo admin e acesso total), sem gravar
auditoria.
"""

import uuid
from io import BytesIO
from typing import Any

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection
from django.test.utils import CaptureQueriesContext
from PIL import Image
from rest_framework.test import APIClient

from marca.domain.autorizacao import ACAO_GERENCIAR_MARCA, acoes_gerais
from marca.services import autorizacao
from tests import apoio
from tests.apoio import Situacao, Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/marca/"
ACOES = f"{BASE}acoes/"
ATIVOS = f"{BASE}ativos/"
RESTAURAR = f"{BASE}restaurar/"
HISTORICO = f"{BASE}historico/"


def _png_sintetico() -> SimpleUploadedFile:
    buf = BytesIO()
    Image.new("RGBA", (16, 16), (29, 78, 216, 255)).save(buf, format="PNG")
    return SimpleUploadedFile("sintetico.png", buf.getvalue(), content_type="image/png")


@pytest.mark.parametrize(
    ("pode_gerenciar_marca", "esperado"),
    [
        (True, (ACAO_GERENCIAR_MARCA,)),
        (False, ()),
    ],
)
def test_funcao_pura_acoes_gerais_decide_pela_permissao(
    pode_gerenciar_marca: bool, esperado: tuple[str, ...]
) -> None:
    assert acoes_gerais(pode_gerenciar_marca=pode_gerenciar_marca) == esperado


def _perfis() -> dict[str, Usuario]:
    admin = apoio.criar_admin("adm.m")

    com_total = apoio.criar_diretor("total.m")
    apoio.dar_cargo(com_total)
    apoio.conceder(com_total, "acesso.total")

    com_permissao = apoio.criar_diretor("perm.m")
    apoio.dar_cargo(com_permissao)
    apoio.conceder(com_permissao, "marca.gerenciar")

    cliente_admin = apoio.cliente_de(admin)
    cargo_resp = cliente_admin.post("/api/v1/permissoes/cargos/", {"nome": "Cargo Marca"})
    assert cargo_resp.status_code == 201, cargo_resp.content
    cargo_id = cargo_resp.json()["id"]
    conc_resp = cliente_admin.post(
        "/api/v1/permissoes/concessoes/",
        {"permissao": "marca.gerenciar", "alvo_tipo": "CARGO", "alvo_id": cargo_id},
    )
    assert conc_resp.status_code == 201, conc_resp.content

    com_permissao_no_cargo = apoio.criar_diretor("funcao.m")
    apoio.dar_cargo(com_permissao_no_cargo, cargo="Cargo Marca")

    com_cargo = apoio.criar_diretor("comum.m")
    apoio.dar_cargo(com_cargo)

    sem_cargo = apoio.criar_diretor("solto.m")

    return {
        "admin": admin,
        "com_total": com_total,
        "com_permissao": com_permissao,
        "com_permissao_no_cargo": com_permissao_no_cargo,
        "com_cargo": com_cargo,
        "sem_cargo": sem_cargo,
    }


def _get_sem_auditoria(cliente: APIClient) -> Any:
    with CaptureQueriesContext(connection) as consultas:
        resposta = cliente.get(ACOES)
    inserts = [
        q["sql"]
        for q in consultas.captured_queries
        if q["sql"].lstrip().upper().startswith("INSERT") and "auditoria" in q["sql"]
    ]
    assert inserts == []
    return resposta


@pytest.mark.parametrize(
    ("perfil", "esperado"),
    [
        ("admin", [ACAO_GERENCIAR_MARCA]),
        ("com_total", [ACAO_GERENCIAR_MARCA]),
        ("com_permissao", [ACAO_GERENCIAR_MARCA]),
        ("com_permissao_no_cargo", [ACAO_GERENCIAR_MARCA]),
        ("com_cargo", []),
        ("sem_cargo", []),
    ],
)
def test_acoes_gerais_devolve_os_codigos_de_cada_perfil(perfil: str, esperado: list[str]) -> None:
    usuario = _perfis()[perfil]

    resposta = _get_sem_auditoria(apoio.cliente_de(usuario))

    assert resposta.status_code == 200
    assert resposta.json() == {"acoes": esperado}


def test_anonimo_recebe_401_nas_acoes_gerais() -> None:
    resposta = APIClient().get(ACOES)

    assert resposta.status_code == 401


def test_servico_de_autorizacao_para_ator_inexistente_ou_inativo_devolve_vazio() -> None:
    inativo = apoio.criar_diretor("inativo.m", situacao=Situacao.INATIVO)
    apoio.conceder(inativo, "marca.gerenciar")

    assert autorizacao.acoes_gerais(uuid.uuid4()) == ()
    assert autorizacao.acoes_gerais(inativo.id) == ()


def test_paridade_entre_acoes_gerais_e_as_rotas_reais() -> None:
    payload_marca = {
        "nome_do_clube": "Clube Paridade",
        "cor_primaria": "#1D4ED8",
        "cor_secundaria": "#334155",
        "cor_acento": "#0369A1",
        "tema_padrao": "claro",
    }

    for nome, usuario in _perfis().items():
        cliente = apoio.cliente_de(usuario)
        resposta = _get_sem_auditoria(cliente)
        assert resposta.status_code == 200, (nome, resposta.content)
        acoes = resposta.json()["acoes"]
        pode_gerenciar = ACAO_GERENCIAR_MARCA in acoes

        put_marca = cliente.put(BASE, payload_marca)
        assert pode_gerenciar is (put_marca.status_code == 200), (nome, put_marca.status_code)
        if not pode_gerenciar:
            assert put_marca.status_code == 403, nome

        post_ativo = cliente.post(
            ATIVOS,
            {"tipo": "ESCUDO", "arquivo": _png_sintetico()},
            format="multipart",
        )
        assert pode_gerenciar is (post_ativo.status_code == 201), (nome, post_ativo.status_code)
        if not pode_gerenciar:
            assert post_ativo.status_code == 403, nome

        post_restaurar = cliente.post(RESTAURAR, {"justificativa": f"Paridade {nome}"})
        assert pode_gerenciar is (post_restaurar.status_code == 200), (nome, post_restaurar.status_code)
        if not pode_gerenciar:
            assert post_restaurar.status_code == 403, nome

        get_historico = cliente.get(HISTORICO)
        assert pode_gerenciar is (get_historico.status_code == 200), (nome, get_historico.status_code)
        if not pode_gerenciar:
            assert get_historico.status_code == 403, nome
