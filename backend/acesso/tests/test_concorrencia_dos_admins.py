"""Sempre existe ao menos um admin ativo, também com dois pedidos ao mesmo tempo (RN-024)."""

import threading
import uuid
from collections.abc import Callable
from typing import Any

import pytest
from django.db import DatabaseError, connection

from acesso.models import SessaoDoAplicativo, Situacao, Usuario
from acesso.services import sessao_do_aplicativo, usuarios
from acesso.tests.conftest import SENHA, criar_diretor
from kernel.errors import BusinessError
from tests.concorrencia import cruzar

pytestmark = pytest.mark.django_db(transaction=True)


def _admin(nome_de_usuario: str) -> Usuario:
    usuario = criar_diretor(nome_de_usuario)
    usuario.tornar_admin()
    usuario.save(update_fields=["admin"])
    return usuario


def _admins_ativos() -> set[uuid.UUID]:
    return set(Usuario.objects.filter(admin=True, situacao=Situacao.ATIVO).values_list("id", flat=True))


@pytest.mark.parametrize("acao", [usuarios.remover_admin, usuarios.desativar])
def test_dois_admins_que_se_tiram_ao_mesmo_tempo_deixam_um(acao: Callable[..., Usuario]) -> None:
    a, b = _admin("adm.a"), _admin("adm.b")

    segunda = cruzar(
        lambda: usuarios.remover_admin(ator=a, usuario_id=b.id), lambda: acao(ator=b, usuario_id=a.id)
    )

    assert segunda == "PERMISSION_DENIED"
    assert _admins_ativos() == {a.id}


def test_desativado_ao_mesmo_tempo_em_que_tira_o_papel_do_outro() -> None:
    a, b = _admin("adm.a"), _admin("adm.b")

    segunda = cruzar(
        lambda: usuarios.desativar(ator=a, usuario_id=b.id),
        lambda: usuarios.remover_admin(ator=b, usuario_id=a.id),
    )

    assert segunda == "PERMISSION_DENIED"
    assert _admins_ativos() == {a.id}


def test_admin_recem_removido_nao_da_o_papel_a_ninguem() -> None:
    a, b, diretor = _admin("adm.a"), _admin("adm.b"), criar_diretor("caio")

    segunda = cruzar(
        lambda: usuarios.remover_admin(ator=a, usuario_id=b.id),
        lambda: usuarios.tornar_admin(ator=b, usuario_id=diretor.id),
    )

    assert segunda == "PERMISSION_DENIED"
    assert _admins_ativos() == {a.id}


def test_admin_recem_removido_nao_reativa_ninguem() -> None:
    a, b, inativo = _admin("adm.a"), _admin("adm.b"), criar_diretor("caio", Situacao.INATIVO)

    segunda = cruzar(
        lambda: usuarios.remover_admin(ator=a, usuario_id=b.id),
        lambda: usuarios.reativar(ator=b, usuario_id=inativo.id),
    )

    assert segunda == "PERMISSION_DENIED"
    inativo.refresh_from_db()
    assert inativo.situacao == Situacao.INATIVO


@pytest.mark.parametrize("todas", [True, False])
def test_admin_recem_removido_nao_encerra_as_sessoes_de_outro(todas: bool) -> None:
    a, b, diretor = _admin("adm.a"), _admin("adm.b"), criar_diretor("caio")
    sessao, _ = sessao_do_aplicativo.entrar_com_senha(
        identificador="caio",
        senha=SENHA,
        origem="198.51.100.4",
        instalacao_id=uuid.uuid4(),
        plataforma="ANDROID",
        modelo="Pixel 8",
    )

    def encerrar() -> Any:
        if todas:
            return sessao_do_aplicativo.encerrar_todas_do_usuario(ator=b, usuario_id=diretor.id)
        return sessao_do_aplicativo.encerrar_do_usuario(ator=b, usuario_id=diretor.id, sessao_id=sessao.id)

    segunda = cruzar(lambda: usuarios.remover_admin(ator=a, usuario_id=b.id), encerrar)

    assert segunda == "PERMISSION_DENIED"
    assert SessaoDoAplicativo.objects.get(pk=sessao.id).encerrada_em is None


def test_os_dois_juntos_nao_dao_impasse_e_sobra_um() -> None:
    """Sem ordem combinada: as travas saem na ordem dos IDs, então um espera o outro e nenhum é desfeito."""
    a, b = _admin("adm.a"), _admin("adm.b")
    barreira = threading.Barrier(2)
    resultados: list[str] = []

    def tirar(ator: Usuario, alvo: Usuario) -> None:
        try:
            barreira.wait(timeout=30)
            usuarios.remover_admin(ator=ator, usuario_id=alvo.id)
            resultados.append("sucesso")
        except BusinessError as erro:
            resultados.append(erro.code)
        except DatabaseError:
            resultados.append("IMPASSE")
        finally:
            connection.close()

    threads = [threading.Thread(target=tirar, args=par) for par in ((a, b), (b, a))]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)

    assert sorted(resultados) == ["PERMISSION_DENIED", "sucesso"]
    assert len(_admins_ativos()) == 1
