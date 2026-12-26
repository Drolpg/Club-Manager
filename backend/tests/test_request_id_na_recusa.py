"""Toda linha de log de uma recusa leva o ID que a resposta devolveu (RNF-13).

O Django escreve a linha da recusa depois que os middlewares terminam. Por isso o teste formata cada linha na
hora em que ela sai, e não no fim: é nesse momento que o ID precisa estar disponível.
"""

import json
import logging
from collections.abc import Iterator
from typing import Any

import pytest
from django.http import HttpRequest, HttpResponse
from django.urls import path
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.test import APIClient

from kernel.errors import BusinessError, handler404, handler500  # noqa: F401
from kernel.logging import JsonFormatter, request_id_var

DADO_PESSOAL = "maria@exemplo.com"


class _Entrada(serializers.Serializer[Any]):
    valor = serializers.DecimalField(max_digits=12, decimal_places=2)


@api_view(["POST"])
@permission_classes([AllowAny])
def _regra_violada(request: Request) -> Response:
    raise BusinessError(code="NAO_ESTA_EM_ANALISE", message="A solicitação não está em análise.")


@api_view(["POST"])
@permission_classes([AllowAny])
def _entrada_invalida(request: Request) -> Response:
    _Entrada(data=request.data).is_valid(raise_exception=True)
    return Response({})


@api_view(["POST"])
def _protegida(request: Request) -> Response:
    return Response({})


@api_view(["POST"])
@permission_classes([AllowAny])
def _erro_inesperado(request: Request) -> Response:
    raise RuntimeError("falhou")


def _erro_fora_da_api(request: HttpRequest) -> HttpResponse:
    raise RuntimeError("falhou")


urlpatterns = [
    path("regra/", _regra_violada),
    path("invalida/", _entrada_invalida),
    path("protegida/", _protegida),
    path("inesperado/", _erro_inesperado),
    path("fora-da-api/", _erro_fora_da_api),
]

# O contrato é gerado uma vez por sessão: pedido aqui, ele sai das rotas reais, e não das rotas deste teste.
pytestmark = [pytest.mark.urls(__name__), pytest.mark.usefixtures("_contrato_da_api")]


class _Coletor(logging.Handler):
    def __init__(self) -> None:
        super().__init__()
        self.setFormatter(JsonFormatter())
        self.linhas: list[dict[str, Any]] = []

    def emit(self, record: logging.LogRecord) -> None:
        self.linhas.append(json.loads(self.format(record)))

    def do_django(self) -> list[dict[str, Any]]:
        return [linha for linha in self.linhas if linha["logger"] == "django.request"]


@pytest.fixture
def coletor() -> Iterator[_Coletor]:
    coletor = _Coletor()
    loggers = [logging.getLogger(), logging.getLogger("django")]
    # Sem repetir a linha quando o logger do Django também repassa para a raiz.
    alvos = loggers[:1] if loggers[1].propagate else loggers
    for logger in alvos:
        logger.addHandler(coletor)
    yield coletor
    for logger in alvos:
        logger.removeHandler(coletor)


@pytest.mark.parametrize(
    ("rota", "status"),
    [
        ("/regra/", 422),
        ("/invalida/", 400),
        ("/protegida/", 401),
        ("/nao-existe/", 404),
        ("/inesperado/", 500),
        ("/fora-da-api/", 500),
    ],
)
def test_toda_linha_da_recusa_leva_o_id_da_resposta(coletor: _Coletor, rota: str, status: int) -> None:
    resposta = APIClient(raise_request_exception=False).post(rota, {"valor": "abc"}, format="json")

    assert resposta.status_code == status
    assert coletor.do_django(), "o Django não escreveu a linha da recusa"
    assert {linha["request_id"] for linha in coletor.linhas} == {resposta["X-Request-ID"]}


def test_o_id_vale_so_para_a_requisicao_dele(coletor: _Coletor) -> None:
    cliente = APIClient()
    primeira = cliente.post("/regra/")
    segunda = cliente.post("/regra/")

    assert [linha["request_id"] for linha in coletor.do_django()] == [
        primeira["X-Request-ID"],
        segunda["X-Request-ID"],
    ]
    assert request_id_var.get() is None


def test_a_linha_da_recusa_continua_sem_dado_pessoal(coletor: _Coletor) -> None:
    APIClient().post(
        f"/invalida/?email={DADO_PESSOAL}",
        {"valor": DADO_PESSOAL},
        format="json",
        headers={"X-Contato": DADO_PESSOAL},
    )

    assert coletor.do_django()
    for linha in coletor.linhas:
        assert set(linha) == {"time", "level", "logger", "message", "request_id"}
        assert DADO_PESSOAL not in json.dumps(linha, ensure_ascii=False)


@pytest.mark.parametrize("request_do_registro", [None, object()])
def test_registro_sem_requisicao_do_django_sai_sem_id(request_do_registro: object) -> None:
    registro = logging.LogRecord("app", logging.INFO, __file__, 1, "x", (), None)
    registro.request = request_do_registro

    assert json.loads(JsonFormatter().format(registro))["request_id"] is None
