"""Testes do middleware que impede cache nas respostas da API (RNF-07, RNF-17, ADR-021)."""

from io import BytesIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.http import FileResponse, HttpRequest, HttpResponse, StreamingHttpResponse
from django.http.response import HttpResponseBase
from django.test import RequestFactory
from PIL import Image
from rest_framework.test import APIClient

from kernel.cache import SemCacheNaApi
from tests import apoio


def _middleware_com_resposta(resposta: HttpResponseBase) -> SemCacheNaApi:
    def get_response(_request: HttpRequest) -> HttpResponseBase:
        return resposta

    return SemCacheNaApi(get_response)


def _imagem_png_bytes() -> bytes:
    buf = BytesIO()
    Image.new("RGBA", (40, 40), (29, 78, 216, 255)).save(buf, format="PNG")
    return buf.getvalue()


@pytest.mark.parametrize("metodo", ["GET", "POST", "HEAD", "OPTIONS"])
@pytest.mark.parametrize("status", [200, 204, 400, 401, 403, 404, 500])
def test_unidade_caminho_da_api_sem_cabecalho_ganha_no_store(metodo: str, status: int) -> None:
    request = RequestFactory().generic(metodo, "/api/v1/exemplo/")
    middleware = _middleware_com_resposta(HttpResponse(status=status))

    resposta = middleware(request)

    assert resposta["Cache-Control"] == "no-store"


@pytest.mark.parametrize(
    ("nome_cabecalho", "valor"),
    [
        ("Cache-Control", "public, max-age=300"),
        ("Cache-Control", "private, no-store"),
        ("Cache-Control", "no-store"),
        ("Cache-Control", ""),
        ("cache-control", "public, max-age=300"),
    ],
)
def test_unidade_preserva_cache_control_ja_definido(nome_cabecalho: str, valor: str) -> None:
    request = RequestFactory().get("/api/v1/exemplo/")
    original = HttpResponse(status=200)
    original[nome_cabecalho] = valor
    middleware = _middleware_com_resposta(original)

    resposta = middleware(request)

    assert resposta["Cache-Control"] == valor


@pytest.mark.parametrize("caminho", ["/health/", "/admin/", "/static/app.js", "/"])
def test_unidade_caminho_fora_da_api_fica_sem_cabecalho(caminho: str) -> None:
    request = RequestFactory().get(caminho)
    middleware = _middleware_com_resposta(HttpResponse(status=200))

    resposta = middleware(request)

    assert "Cache-Control" not in resposta


def test_unidade_streaming_e_file_response_sob_api_recebem_ou_preservam_cabecalho() -> None:
    request = RequestFactory().get("/api/v1/arquivo/")

    streaming_sem = _middleware_com_resposta(StreamingHttpResponse(iter([b"dados"])))(request)
    assert streaming_sem["Cache-Control"] == "no-store"

    streaming_com = StreamingHttpResponse(iter([b"dados"]))
    streaming_com["Cache-Control"] = "private, no-store"
    assert _middleware_com_resposta(streaming_com)(request)["Cache-Control"] == "private, no-store"

    arquivo_sem = _middleware_com_resposta(FileResponse(BytesIO(b"conteudo")))(request)
    assert arquivo_sem["Cache-Control"] == "no-store"


@pytest.mark.django_db
def test_integracao_rota_aberta_sem_diretiva_ganha_no_store(client: APIClient) -> None:
    resposta = client.get("/api/v1/marca/")

    assert resposta.status_code == 200
    assert resposta["Cache-Control"] == "no-store"


@pytest.mark.django_db
def test_integracao_ativo_vinculado_da_marca_mantem_cache_publico(
    client: APIClient, client_admin: APIClient
) -> None:
    arquivo = SimpleUploadedFile("escudo.png", _imagem_png_bytes(), content_type="image/png")
    envio = client_admin.post(
        "/api/v1/marca/ativos/",
        {"tipo": "ESCUDO", "arquivo": arquivo},
        format="multipart",
    )
    assert envio.status_code == 201
    ativo = envio.json()

    vinculo = client_admin.put(
        "/api/v1/marca/",
        {
            "nome_do_clube": "Clube Sem Cache",
            "cor_primaria": "#1D4ED8",
            "cor_secundaria": "#334155",
            "cor_acento": "#0369A1",
            "tema_padrao": "claro",
            "escudo_id": ativo["id"],
        },
    )
    assert vinculo.status_code == 200
    assert vinculo["Cache-Control"] == "no-store"

    entrega = client.get(ativo["url"])

    assert entrega.status_code == 200
    assert entrega["Cache-Control"] == "public, max-age=300"


@pytest.mark.django_db
def test_integracao_rota_autenticada_metodos_validacao_e_204_ganham_no_store(
    client: APIClient, client_admin: APIClient, client_diretor: APIClient
) -> None:
    autenticada = client_diretor.get("/api/v1/permissoes/minhas/")
    assert autenticada.status_code == 200
    assert autenticada["Cache-Control"] == "no-store"

    head = client.head("/api/v1/acesso/configuracao/")
    assert head.status_code == 200
    assert head["Cache-Control"] == "no-store"

    options = client.options("/api/v1/acesso/configuracao/")
    assert options.status_code == 200
    assert options["Cache-Control"] == "no-store"

    validacao = client_admin.put(
        "/api/v1/marca/",
        {
            "nome_do_clube": "Clube",
            "cor_primaria": "invalida",
            "cor_secundaria": "#334155",
            "cor_acento": "#0369A1",
            "tema_padrao": "claro",
        },
    )
    assert validacao.status_code == 400
    assert validacao["Cache-Control"] == "no-store"

    saida = client_diretor.delete("/api/v1/acesso/sessao/")
    assert saida.status_code == 204
    assert saida["Cache-Control"] == "no-store"


@pytest.mark.django_db
def test_integracao_erro_401_sem_sessao_ganha_no_store(client: APIClient) -> None:
    resposta = client.get("/api/v1/permissoes/minhas/")

    assert resposta.status_code == 401
    assert resposta["Cache-Control"] == "no-store"


@pytest.mark.django_db
def test_integracao_erro_404_de_caminho_inexistente_sob_api_ganha_no_store(client: APIClient) -> None:
    resposta = client.get("/api/v1/caminho-inexistente-sem-cache/")

    assert resposta.status_code == 404
    assert resposta["Cache-Control"] == "no-store"


@pytest.mark.django_db
def test_integracao_erro_403_de_csrf_ganha_no_store() -> None:
    admin = apoio.criar_admin("admin.semcache")
    cliente_csrf = APIClient(enforce_csrf_checks=True)
    cliente_csrf.force_login(admin)

    resposta = cliente_csrf.post("/api/v1/marca/restaurar/", {})

    assert resposta.status_code == 403
    assert resposta.json()["error"]["code"] == "CSRF_FAILED"
    assert resposta["Cache-Control"] == "no-store"


@pytest.mark.django_db
def test_integracao_caminho_fora_da_api_fica_sem_cabecalho(client: APIClient) -> None:
    resposta = client.get("/health/")

    assert "Cache-Control" not in resposta
