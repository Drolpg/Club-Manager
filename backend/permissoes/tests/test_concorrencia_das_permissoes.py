"""Classificar e conceder ao mesmo tempo que o admin perde o papel (RN-024).

Os cargos são criados aqui: um teste transacional anterior pode ter esvaziado os dados semeados.
"""

from collections.abc import Callable
from typing import Any

import pytest

from permissoes.catalogo import CONVITES_GERENCIAR
from permissoes.models import Cargo, Classificacao, Concessao
from permissoes.services import classificacao, concessoes
from tests.apoio import Usuario, criar_admin, criar_diretor
from tests.concorrencia import cruzar

pytestmark = pytest.mark.django_db(transaction=True)


def _tirar_o_papel(usuario: Usuario) -> Callable[[], Any]:
    return lambda: Usuario.objects.filter(pk=usuario.pk).update(admin=False)


def test_admin_recem_removido_nao_classifica() -> None:
    admin, diretor = criar_admin(), criar_diretor()
    cargo = Cargo.objects.create(nome="Cargo da corrida")

    segunda = cruzar(
        _tirar_o_papel(admin), lambda: classificacao.classificar(admin.id, diretor.id, cargo.id, [])
    )

    assert segunda == "PERMISSION_DENIED"
    assert not Classificacao.objects.exists()


@pytest.mark.parametrize("total", [True, False])
def test_admin_recem_removido_nao_concede(total: bool) -> None:
    admin, diretor = criar_admin(), criar_diretor()

    def conceder() -> Any:
        if total:
            return concessoes.conceder_acesso_total(admin.id, diretor.id)
        return concessoes.conceder(admin.id, CONVITES_GERENCIAR, "USUARIO", diretor.id)

    segunda = cruzar(_tirar_o_papel(admin), conceder)

    assert segunda == "PERMISSION_DENIED"
    assert not Concessao.objects.exists()


def test_admin_recem_removido_nao_revoga() -> None:
    admin, diretor = criar_admin(), criar_diretor()
    concessao, _ = concessoes.conceder(admin.id, CONVITES_GERENCIAR, "USUARIO", diretor.id)

    segunda = cruzar(_tirar_o_papel(admin), lambda: concessoes.revogar(admin.id, concessao.id))

    assert segunda == "PERMISSION_DENIED"
    assert Concessao.objects.get(pk=concessao.pk).ativa
