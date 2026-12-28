"""Dois administradores ao mesmo tempo: um só registro por código, e nenhum arquivo sobrando (RN-049)."""

from pathlib import Path

import pytest

from aplicativo.models import VersaoDoAplicativo
from aplicativo.services import versoes
from aplicativo.tests.apoio import no_disco, publicar
from tests import apoio
from tests.concorrencia import cruzar

pytestmark = pytest.mark.django_db(transaction=True)

ANTIGA = "VERSAO_DO_APLICATIVO_ANTIGA"


@pytest.fixture
def outro(admin: apoio.Usuario) -> apoio.Usuario:
    segundo = apoio.criar_diretor("caio")
    segundo.admin = True
    segundo.save()
    return segundo


@pytest.mark.parametrize("ja_ha_uma", [False, True])
def test_o_mesmo_codigo_duas_vezes(
    admin: apoio.Usuario, outro: apoio.Usuario, pasta: Path, ja_ha_uma: bool
) -> None:
    if ja_ha_uma:
        publicar(admin.id, codigo=1)
    antes = len(no_disco(pasta))

    resultado = cruzar(lambda: publicar(admin.id, codigo=3), lambda: publicar(outro.id, codigo=3))

    assert resultado == ANTIGA
    assert VersaoDoAplicativo.objects.filter(codigo=3).count() == 1
    assert len(no_disco(pasta)) == antes + 1


def test_o_codigo_menor_que_chega_junto_e_recusado(admin: apoio.Usuario, outro: apoio.Usuario) -> None:
    publicar(admin.id, codigo=1)

    assert cruzar(lambda: publicar(admin.id, codigo=5), lambda: publicar(outro.id, codigo=4)) == ANTIGA


def test_retirar_duas_vezes(admin: apoio.Usuario, outro: apoio.Usuario) -> None:
    versao = publicar(admin.id)

    resultado = cruzar(
        lambda: versoes.retirar(ator_id=admin.id, versao_id=versao.id, motivo="Um."),
        lambda: versoes.retirar(ator_id=outro.id, versao_id=versao.id, motivo="Dois."),
    )

    assert resultado == "VERSAO_JA_RETIRADA"
    versao.refresh_from_db()
    assert versao.motivo_da_retirada == "Um."
