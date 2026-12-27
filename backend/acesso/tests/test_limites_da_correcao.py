"""Quantas correções de nome e trocas de e-mail cabem numa hora: cada uma manda e-mail e é auditada."""

import threading
import time
from collections.abc import Callable, Iterator
from datetime import timedelta
from typing import Any
from unittest import mock

import pytest
from django.core import mail
from django.db import connection
from django.test import RequestFactory
from django.utils import timezone
from rest_framework.request import Request
from rest_framework.test import APIClient

from acesso import tasks
from acesso.http.permissions import limitar_por_ip
from acesso.models import Situacao, TrocaDeEmail, Usuario
from acesso.services import cadastro, correcao, senha
from acesso.tests.conftest import criar_diretor
from auditoria import public as auditoria
from kernel import rate_limit
from kernel.errors import BusinessError
from tests import apoio

USUARIOS = "/api/v1/acesso/usuarios/"
NOVO = "novo@novo.exemplo"


@pytest.fixture(autouse=True)
def _executar_na_hora_o_que_roda_depois_do_commit(request: pytest.FixtureRequest) -> Iterator[None]:
    if request.node.get_closest_marker("sem_atalho_de_commit"):
        yield
        return
    with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
        yield


@pytest.fixture
def outra_admin(db: None) -> Usuario:
    usuario = criar_diretor("adm.beto")
    usuario.tornar_admin()
    usuario.save(update_fields=["admin"])
    return usuario


def _corrigir(client: APIClient, usuario: Usuario, nome: str) -> Any:
    return client.post(f"{USUARIOS}{usuario.id}/nome/", {"nome": nome})


def _trocar(client: APIClient, usuario: Usuario, email: str) -> Any:
    return client.post(f"{USUARIOS}{usuario.id}/trocar-email/", {"email": email})


def _barrado(resposta: Any) -> bool:
    if resposta.status_code != 429:
        return False
    assert resposta.json()["error"]["code"] == "MUITAS_TENTATIVAS"
    return True


@pytest.mark.django_db
def test_a_sexta_correcao_do_mesmo_nome_na_hora_e_recusada_sem_deixar_rastro(
    client_admin: APIClient, diretor: Usuario
) -> None:
    for n in range(5):
        assert _corrigir(client_admin, diretor, f"Bia {'I' * (n + 1)}").status_code == 200
    mail.outbox.clear()

    assert _barrado(_corrigir(client_admin, diretor, "Outra"))

    diretor.refresh_from_db()
    assert (diretor.nome, mail.outbox) == ("Bia IIIII", [])
    assert len(auditoria.historico_do_item("usuario", diretor.id)) == 5
    # O limite é de cada conta.
    assert _corrigir(client_admin, criar_diretor("caio"), "Caio").status_code == 200


@pytest.mark.django_db
def test_outro_admin_nao_passa_do_limite_da_conta(
    client_admin: APIClient, outra_admin: Usuario, diretor: Usuario
) -> None:
    for n in range(5):
        _corrigir(client_admin, diretor, f"Bia {'I' * (n + 1)}")

    assert _barrado(_corrigir(apoio.cliente_de(outra_admin), diretor, "Outra"))


@pytest.mark.django_db
def test_o_que_nao_muda_o_nome_nao_gasta_o_limite(client_admin: APIClient, diretor: Usuario) -> None:
    for _vez in range(6):
        assert _corrigir(client_admin, diretor, diretor.nome).status_code == 200
        assert _corrigir(client_admin, diretor, "Bia\u200b").status_code == 400

    assert _corrigir(client_admin, diretor, "Beatriz").status_code == 200


@pytest.mark.django_db
def test_um_admin_corrige_ate_vinte_nomes_por_hora(
    client_admin: APIClient, outra_admin: Usuario, diretor: Usuario
) -> None:
    contas = [criar_diretor(f"dir{n}") for n in range(4)]
    for n in range(20):
        assert _corrigir(client_admin, contas[n % 4], f"Nome {'I' * (n + 1)}").status_code == 200

    # A tentativa barrada pelo limite de quem pede não gasta o da conta.
    assert all(_barrado(_corrigir(client_admin, diretor, "Outra")) for _vez in range(6))
    assert _corrigir(apoio.cliente_de(outra_admin), diretor, "Beatriz").status_code == 200


@pytest.mark.django_db
def test_o_mesmo_destino_recebe_ate_tres_links_por_hora_de_qualquer_conta_ou_admin(
    client_admin: APIClient, outra_admin: Usuario
) -> None:
    contas = [criar_diretor(f"dir{n}") for n in range(4)]
    for conta in contas[:3]:
        assert _trocar(client_admin, conta, NOVO).status_code == 202
    mail.outbox.clear()

    assert _barrado(_trocar(client_admin, contas[3], NOVO.upper()))
    assert _barrado(_trocar(apoio.cliente_de(outra_admin), contas[3], NOVO))

    assert mail.outbox == []
    assert not TrocaDeEmail.objects.filter(usuario=contas[3]).exists()
    assert _trocar(client_admin, contas[3], "outro@novo.exemplo").status_code == 202


@pytest.mark.django_db
def test_um_admin_pede_ate_dez_trocas_por_hora(client_admin: APIClient, outra_admin: Usuario) -> None:
    contas = [criar_diretor(f"dir{n}") for n in range(11)]
    for n, conta in enumerate(contas[:10]):
        assert _trocar(client_admin, conta, f"n{n}@novo.exemplo").status_code == 202

    assert all(_barrado(_trocar(client_admin, contas[10], "n10@novo.exemplo")) for _vez in range(4))
    # O pedido barrado não gastou o limite da conta nem o do destino.
    assert _trocar(apoio.cliente_de(outra_admin), contas[10], "n10@novo.exemplo").status_code == 202


@pytest.mark.django_db
def test_o_cadastro_vencido_nao_impede_o_pedido(client_admin: APIClient, diretor: Usuario) -> None:
    """A rotina de hora em hora ainda não o descartou, e ele prendia o endereço."""
    vencido = criar_diretor("caio", Situacao.AGUARDANDO_VERIFICACAO)
    Usuario.objects.filter(pk=vencido.pk).update(email=NOVO, criado_em=timezone.now() - timedelta(hours=25))
    recente = criar_diretor("dani", Situacao.AGUARDANDO_VERIFICACAO)

    assert _trocar(client_admin, diretor, NOVO).status_code == 202
    assert _trocar(client_admin, diretor, recente.email).json()["error"]["code"] == "EMAIL_EM_USO"

    assert not Usuario.objects.filter(pk=vencido.pk).exists()
    assert Usuario.objects.filter(pk=recente.pk).exists()


# Pedidos ao mesmo tempo.


def _juntos(vezes: int, chamada: Callable[[], Any]) -> list[str]:
    """Solta as chamadas no mesmo instante. Conferir o limite demora, para a corrida aparecer."""
    largada = threading.Barrier(vezes)
    resultados: list[str] = []
    original = rate_limit.exceeded

    def conferir_devagar(*args: Any, **kwargs: Any) -> bool:
        passou = original(*args, **kwargs)
        time.sleep(0.3)
        return passou

    def rodar() -> None:
        try:
            largada.wait(timeout=30)
            chamada()
            resultados.append("passou")
        except BusinessError as erro:
            resultados.append(erro.code)
        finally:
            connection.close()

    with mock.patch.object(rate_limit, "exceeded", conferir_devagar):
        threads = [threading.Thread(target=rodar) for _ in range(vezes)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(timeout=30)
    assert len(resultados) == vezes
    return resultados


def test_pedidos_simultaneos_do_mesmo_lugar_nao_passam_de_vinte_por_minuto() -> None:
    pedido = Request(RequestFactory().post("/", REMOTE_ADDR="203.0.113.7"))

    resultados = _juntos(30, lambda: limitar_por_ip(pedido))

    assert (resultados.count("passou"), resultados.count("MUITAS_TENTATIVAS")) == (20, 10)


@pytest.mark.sem_atalho_de_commit
@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize(
    ("pedir", "tarefa"),
    [
        (lambda: senha.pedir_recuperacao(email="bia@exemplo.com"), tasks.enviar_email_de_recuperacao),
        (lambda: cadastro.reenviar_verificacao(identificador="bia"), tasks.enviar_email_de_verificacao),
    ],
    ids=["recuperacao", "reenvio"],
)
def test_pedidos_simultaneos_de_link_nao_passam_de_tres_por_hora(
    pedir: Callable[[], None], tarefa: Any
) -> None:
    with mock.patch.object(tarefa, "delay") as delay:
        _juntos(8, pedir)

    assert delay.call_count == 3


@pytest.mark.sem_atalho_de_commit
@pytest.mark.django_db(transaction=True)
def test_correcoes_simultaneas_nao_passam_do_limite(admin: Usuario) -> None:
    bia = criar_diretor("bia")
    nomes = iter([f"Bia {'I' * n}" for n in range(1, 9)])

    resultados = _juntos(8, lambda: correcao.corrigir_nome(ator=admin, usuario_id=bia.id, nome=next(nomes)))

    assert (resultados.count("passou"), resultados.count("MUITAS_TENTATIVAS")) == (5, 3)
