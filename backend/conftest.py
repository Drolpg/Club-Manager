"""Fixtures compartilhadas pelos testes de todos os módulos."""

from collections.abc import Iterator

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from acesso.models import Usuario
from tests import apoio

# Confere cada resposta da API nos testes contra o contrato OpenAPI (Q5-A e Q6-A do contrato da API).
pytest_plugins = ["tests.conferencia_do_contrato"]


@pytest.fixture(autouse=True)
def _contadores_zerados() -> Iterator[None]:
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def admin(db: None) -> Usuario:
    return apoio.criar_admin()


@pytest.fixture
def diretor(db: None) -> Usuario:
    return apoio.criar_diretor()


@pytest.fixture
def client() -> APIClient:
    return APIClient()


@pytest.fixture
def client_admin(admin: Usuario) -> APIClient:
    return apoio.cliente_de(admin)


@pytest.fixture
def client_diretor(diretor: Usuario) -> APIClient:
    return apoio.cliente_de(diretor)


@pytest.fixture
def tratadores_de_eventos() -> Iterator[None]:
    """Guarda os tratadores de eventos registrados pelo sistema (no `ready`) e os devolve no fim.

    Os testes que chamam `kernel.events.unsubscribe_all_for_tests()` ou registram tratadores próprios usam
    esta fixture, para os testes seguintes não dependerem da ordem (mesmo padrão das fixtures de portas).
    """
    from kernel import events

    guardados = events.copiar_registro()
    try:
        yield
    finally:
        events.restaurar_registro(guardados)
