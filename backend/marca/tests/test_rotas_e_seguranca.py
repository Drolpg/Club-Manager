"""Testes HTTP, segurança, headers, CSRF, OpenAPI e permissões do módulo `marca` (CP3)."""

import uuid
from io import BytesIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection
from django.test.utils import CaptureQueriesContext
from PIL import Image
from pytest_django import DjangoAssertNumQueries
from rest_framework.test import APIClient

from auditoria import public as auditoria
from tests import apoio

pytestmark = pytest.mark.django_db

MARCA_URL = "/api/v1/marca/"
ATIVOS_URL = "/api/v1/marca/ativos/"
RESTAURAR_URL = "/api/v1/marca/restaurar/"
HISTORICO_URL = "/api/v1/marca/historico/"


def _imagem_bytes(formato: str = "PNG", largura: int = 40, altura: int = 40) -> bytes:
    buf = BytesIO()
    Image.new("RGBA", (largura, altura), (29, 78, 216, 255)).save(buf, format=formato)
    return buf.getvalue()


def _upload(conteudo: bytes, nome: str = "escudo.png", content_type: str = "image/png") -> SimpleUploadedFile:
    return SimpleUploadedFile(nome, conteudo, content_type=content_type)


def test_ca01_ca11_get_marca_publico_retorna_padrao_neutro_sem_dados_pessoais(
    client: APIClient,
) -> None:
    resposta = client.get(MARCA_URL)

    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["nome_do_clube"] == "Club Manager"
    assert dados["cor_primaria"] == "#1D4ED8"
    assert dados["cor_secundaria"] == "#334155"
    assert dados["cor_acento"] == "#0369A1"
    assert dados["tema_padrao"] == "claro"
    assert dados["escudo_url"] is None
    assert dados["simbolo_secundario_url"] is None
    assert dados["icones"] == {
        "inicio": None,
        "aprovacoes": None,
        "financeiro": None,
        "eventos": None,
        "comunicacao": None,
        "relatorios": None,
    }
    assert set(dados["temas"].keys()) == {"claro", "escuro", "neutro"}
    assert dados["avisos_contraste"] == []
    assert "atualizado_por_id" not in dados
    assert "historico" not in dados


def test_ca14_anonimo_e_diretor_sem_permissao_sao_bloqueados(
    client: APIClient, client_diretor: APIClient
) -> None:
    assert client.put(MARCA_URL, {}).status_code == 401
    assert client.post(RESTAURAR_URL, {}).status_code == 401
    assert client.get(HISTORICO_URL).status_code == 401
    assert (
        client.post(
            ATIVOS_URL,
            {"tipo": "ESCUDO", "arquivo": _upload(_imagem_bytes())},
            format="multipart",
        ).status_code
        == 401
    )

    for chamada in (
        client_diretor.put(
            MARCA_URL,
            {
                "nome_do_clube": "X",
                "cor_primaria": "#1D4ED8",
                "cor_secundaria": "#334155",
                "cor_acento": "#0369A1",
                "tema_padrao": "claro",
            },
        ),
        client_diretor.post(
            ATIVOS_URL,
            {"tipo": "ESCUDO", "arquivo": _upload(_imagem_bytes())},
            format="multipart",
        ),
        client_diretor.post(RESTAURAR_URL, {}),
        client_diretor.get(HISTORICO_URL),
    ):
        assert chamada.status_code == 403
        assert chamada.json()["error"]["code"] == "PERMISSION_DENIED"


def test_csrf_enforced_na_escrita_de_marca(admin: apoio.Usuario) -> None:
    client = APIClient(enforce_csrf_checks=True)
    client.force_login(admin)

    sem_token = client.post(RESTAURAR_URL, {})
    assert sem_token.status_code == 403
    assert sem_token.json()["error"]["code"] == "CSRF_FAILED"


def test_ca04_ca05_ca06_validacoes_de_entrada_http(client_admin: APIClient) -> None:
    resp_cor = client_admin.put(
        MARCA_URL,
        {
            "nome_do_clube": "Clube",
            "cor_primaria": "azul",
            "cor_secundaria": "#334155",
            "cor_acento": "#0369A1",
            "tema_padrao": "claro",
        },
    )
    assert resp_cor.status_code == 400
    assert resp_cor.json()["error"]["code"] == "VALIDATION_ERROR"

    resp_svg = client_admin.post(
        ATIVOS_URL,
        {
            "tipo": "ESCUDO",
            "arquivo": _upload(b"<svg></svg>", "escudo.svg", "image/svg+xml"),
        },
        format="multipart",
    )
    assert resp_svg.status_code == 400
    assert resp_svg.json()["error"]["code"] == "VALIDATION_ERROR"

    resp_dim = client_admin.post(
        ATIVOS_URL,
        {
            "tipo": "ICONE_INICIO",
            "arquivo": _upload(_imagem_bytes("PNG", 513, 32), "i.png", "image/png"),
        },
        format="multipart",
    )
    assert resp_dim.status_code == 400
    assert resp_dim.json()["error"]["code"] == "VALIDATION_ERROR"


def test_ca09_ca12_ca13_ca15_ca16_ciclo_completo_ativos_entrega_restauracao_e_historico(
    client: APIClient,
) -> None:
    diretor = apoio.criar_diretor("carlos.m11")
    apoio.conceder(diretor, "marca.gerenciar")
    client_gestor = apoio.cliente_de(diretor)

    up1 = client_gestor.post(
        ATIVOS_URL,
        {"tipo": "ESCUDO", "arquivo": _upload(_imagem_bytes("PNG", 48, 48), "e1.png")},
        format="multipart",
    )
    assert up1.status_code == 201
    ativo1 = up1.json()
    assert ativo1["url"] == f"{ATIVOS_URL}{ativo1['id']}/"

    # Antes de vincular na configuração, a rota pública responde 404.
    assert client.get(ativo1["url"]).status_code == 404

    up_icone = client_gestor.post(
        ATIVOS_URL,
        {
            "tipo": "ICONE_FINANCEIRO",
            "arquivo": _upload(_imagem_bytes("WEBP", 32, 32), "f.webp", "image/webp"),
        },
        format="multipart",
    )
    assert up_icone.status_code == 201
    icone_id = up_icone.json()["id"]

    # Slot com tipo incompatível falha 400.
    erro_slot = client_gestor.put(
        MARCA_URL,
        {
            "nome_do_clube": "Clube Real",
            "cor_primaria": "#C8102E",
            "cor_secundaria": "#111827",
            "cor_acento": "#0F766E",
            "tema_padrao": "escuro",
            "escudo_id": icone_id,
        },
    )
    assert erro_slot.status_code == 400

    put1 = client_gestor.put(
        MARCA_URL,
        {
            "nome_do_clube": "Clube Real",
            "cor_primaria": "#C8102E",
            "cor_secundaria": "#111827",
            "cor_acento": "#0F766E",
            "tema_padrao": "escuro",
            "escudo_id": ativo1["id"],
            "icones": {"financeiro": icone_id},
        },
    )
    assert put1.status_code == 200
    dados_put1 = put1.json()
    assert dados_put1["escudo_url"] == ativo1["url"]
    assert dados_put1["icones"]["financeiro"] == up_icone.json()["url"]

    # Ativo vinculado é servido publicamente com headers seguros.
    entrega = client.get(ativo1["url"])
    assert entrega.status_code == 200
    assert entrega["Content-Type"] == "image/png"
    assert entrega["X-Content-Type-Options"] == "nosniff"
    assert entrega["Content-Security-Policy"] == "default-src 'none'; sandbox"
    assert entrega["Cache-Control"] == "public, max-age=300"

    # Substituição desvincula ativo1 (passa a responder 404).
    up2 = client_gestor.post(
        ATIVOS_URL,
        {"tipo": "ESCUDO", "arquivo": _upload(_imagem_bytes("WEBP", 48, 48), "e2.webp", "image/webp")},
        format="multipart",
    )
    assert up2.status_code == 201
    ativo2 = up2.json()
    put2 = client_gestor.put(
        MARCA_URL,
        {
            "nome_do_clube": "Clube Real",
            "cor_primaria": "#C8102E",
            "cor_secundaria": "#111827",
            "cor_acento": "#0F766E",
            "tema_padrao": "escuro",
            "escudo_id": ativo2["id"],
        },
    )
    assert put2.status_code == 200
    assert client.get(ativo1["url"]).status_code == 404
    assert client.get(ativo2["url"]).status_code == 200
    assert client.get(f"{ATIVOS_URL}{uuid.uuid7()}/").status_code == 404

    # Restauração desvincula tudo e registra auditoria.
    restaurada = client_gestor.post(RESTAURAR_URL, {"justificativa": "Reset"})
    assert restaurada.status_code == 200
    assert restaurada.json()["nome_do_clube"] == "Club Manager"
    assert restaurada.json()["escudo_url"] is None
    assert client.get(ativo2["url"]).status_code == 404

    hist = client_gestor.get(HISTORICO_URL)
    assert hist.status_code == 200
    itens = hist.json()
    assert len(itens) >= 6
    assert itens[0]["acao"] == "MARCA_RESTAURADA"


def test_historico_nao_consulta_por_imagem(
    client_admin: APIClient, django_assert_num_queries: DjangoAssertNumQueries
) -> None:
    def enviar(largura: int) -> str:
        envio = client_admin.post(
            ATIVOS_URL,
            {"tipo": "ESCUDO", "arquivo": _upload(_imagem_bytes("PNG", largura, 32))},
            format="multipart",
        )
        assert envio.status_code == 201, envio.content
        return str(envio.json()["id"])

    enviadas = [enviar(32)]
    with CaptureQueriesContext(connection) as com_uma:
        assert client_admin.get(HISTORICO_URL).status_code == 200
    # Contado já: o próximo pedido zera o registro das consultas.
    quantas = len(com_uma)
    enviadas += [enviar(largura) for largura in range(33, 40)]
    auditoria.registrar(ator_id=None, acao="DE_OUTRO", item_tipo="cobranca", item_id=uuid.uuid7())

    with django_assert_num_queries(quantas):
        resposta = client_admin.get(HISTORICO_URL)

    assert [item["item_id"] for item in resposta.json()] == enviadas[::-1]


def test_historico_diz_quem_fez_com_o_nome_do_cadastro_de_agora(client_admin: APIClient) -> None:
    gestor = apoio.criar_diretor("gestor")
    apoio.conceder(gestor, "marca.gerenciar")
    client_gestor = apoio.cliente_de(gestor)
    assert client_gestor.post(RESTAURAR_URL, {}).status_code == 200
    auditoria.registrar(
        ator_id=None, acao="ATIVO_DE_MARCA_ENVIADO", item_tipo="marca.ativo", item_id=uuid.uuid7()
    )
    gestor.nome = "Nome Corrigido"
    gestor.save(update_fields=["nome"])
    assert client_admin.post(f"/api/v1/acesso/usuarios/{gestor.id}/desativar/").status_code == 200

    do_sistema, do_gestor = client_admin.get(HISTORICO_URL).json()

    assert (do_sistema["ator_id"], do_sistema["ator"]) == (None, None)
    assert do_gestor["ator_id"] == str(gestor.id)
    # Só o ID e o nome: nem e-mail, nem telefone, nem a situação da conta.
    assert do_gestor["ator"] == {"id": str(gestor.id), "nome": "Nome Corrigido"}


def test_historico_nao_consulta_por_pessoa(
    client_admin: APIClient, django_assert_num_queries: DjangoAssertNumQueries
) -> None:
    def agir(nome_de_usuario: str) -> str:
        pessoa = apoio.criar_diretor(nome_de_usuario)
        auditoria.registrar(
            ator_id=pessoa.id, acao="MARCA_ATUALIZADA", item_tipo="marca.configuracao", item_id=uuid.uuid7()
        )
        return pessoa.nome

    nomes = [agir("primeiro")]
    with CaptureQueriesContext(connection) as com_uma:
        assert client_admin.get(HISTORICO_URL).status_code == 200
    quantas = len(com_uma)
    nomes += [agir(f"outro{i}") for i in range(6)]

    with django_assert_num_queries(quantas):
        resposta = client_admin.get(HISTORICO_URL)

    assert [item["ator"]["nome"] for item in resposta.json()] == nomes[::-1]


def test_rotas_de_marca_aparecem_no_schema_openapi(client_admin: APIClient) -> None:
    resposta = client_admin.get("/api/v1/schema/", headers={"Accept": "application/json"})

    assert resposta.status_code == 200
    paths = resposta.json()["paths"]
    for caminho in (
        "/api/v1/marca/",
        "/api/v1/marca/ativos/",
        "/api/v1/marca/ativos/{ativo_id}/",
        "/api/v1/marca/restaurar/",
        "/api/v1/marca/historico/",
    ):
        assert caminho in paths
