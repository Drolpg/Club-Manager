"""Retirar uma versão: a anterior volta a ser oferecida, e o registro fica (RF-198, RN-050, RN-053)."""

import uuid

import pytest

from aplicativo.services import versoes
from aplicativo.tests.apoio import publicar
from auditoria import public as auditoria
from kernel.errors import BusinessError
from tests import apoio

pytestmark = pytest.mark.django_db


def _recusa(ator: apoio.Usuario, versao_id: uuid.UUID, motivo: str = "Fecha sozinho.") -> str:
    with pytest.raises(BusinessError) as erro:
        versoes.retirar(ator_id=ator.id, versao_id=versao_id, motivo=motivo)
    return erro.value.code


def test_retirar_volta_a_oferecer_a_anterior_e_fica_na_auditoria(admin: apoio.Usuario) -> None:
    anterior = publicar(admin.id, codigo=3)
    ruim = publicar(admin.id, codigo=4, versao="1.3.0")

    retirada = versoes.retirar(ator_id=admin.id, versao_id=ruim.id, motivo=" Fecha sozinho. ")

    assert versoes.atual() == anterior
    assert retirada.retirada_por_id == admin.id
    assert retirada.retirada_em is not None
    assert retirada.motivo_da_retirada == "Fecha sozinho."
    ultimo = auditoria.historico_do_item("aplicativo.versao", ruim.id)[-1]
    assert (ultimo.acao, ultimo.ator_id, ultimo.justificativa) == (
        "APLICATIVO_RETIRADO",
        admin.id,
        "Fecha sozinho.",
    )
    assert ultimo.dados["codigo"] == 4


def test_retirar_a_unica_deixa_sem_versao(admin: apoio.Usuario) -> None:
    unica = publicar(admin.id)

    versoes.retirar(ator_id=admin.id, versao_id=unica.id, motivo="Fecha sozinho.")

    assert versoes.atual() is None


def test_recusas(admin: apoio.Usuario, diretor: apoio.Usuario) -> None:
    publicada = publicar(admin.id)

    assert _recusa(diretor, publicada.id) == "PERMISSION_DENIED"
    assert _recusa(admin, uuid.uuid4()) == "NOT_FOUND"
    assert _recusa(admin, publicada.id, motivo="  ") == "VALIDATION_ERROR"
    assert _recusa(admin, publicada.id, motivo="a" * 301) == "VALIDATION_ERROR"
    versoes.retirar(ator_id=admin.id, versao_id=publicada.id, motivo="Fecha sozinho.")
    assert _recusa(admin, publicada.id) == "VERSAO_JA_RETIRADA"
