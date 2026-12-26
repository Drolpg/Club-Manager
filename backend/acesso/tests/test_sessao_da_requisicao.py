"""A API pública de `acesso` diz qual sessão do aplicativo autenticou a requisição (ADR-024)."""

import uuid

import pytest
from django.utils import timezone

import acesso.public
from acesso.models import ModoDeEntrada, Plataforma, Usuario
from acesso.services import sessao_do_aplicativo as servico

pytestmark = pytest.mark.django_db


def test_a_credencial_da_sessao_do_app_da_o_id_dela(diretor: Usuario) -> None:
    sessao, _ = servico.abrir(
        usuario=diretor,
        instalacao_id=uuid.uuid4(),
        plataforma=Plataforma.ANDROID,
        modelo="Pixel 8",
        modo=ModoDeEntrada.SENHA,
        agora=timezone.now(),
    )

    assert acesso.public.id_da_sessao_do_aplicativo(sessao) == sessao.id


@pytest.mark.parametrize("credencial", [None, "cma_qualquer", object()])
def test_sem_a_sessao_do_app_nao_ha_id(credencial: object) -> None:
    assert acesso.public.id_da_sessao_do_aplicativo(credencial) is None
