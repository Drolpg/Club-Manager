"""O e-mail de conta que não saiu é tentado de novo, e o que saiu não se repete."""

import smtplib
import threading
from collections.abc import Callable, Sequence
from typing import Any
from unittest import mock

import pytest
from django.core import mail
from django.core.mail import EmailMultiAlternatives
from django.db import connection
from django.utils import timezone

from acesso import tasks
from acesso.models import Situacao, SituacaoDaTroca, TrocaDeEmail, Usuario
from acesso.services import correcao, emails
from acesso.tests.conftest import criar_diretor
from kernel import correio

ANTIGO = "bia@exemplo.com"
NOVO = "beatriz@novo.exemplo"
CASOS = {
    "verificacao": (tasks.enviar_email_de_verificacao, "caio@exemplo.com"),
    "recuperacao": (tasks.enviar_email_de_recuperacao, ANTIGO),
    "nome corrigido": (tasks.enviar_email_de_nome_corrigido, ANTIGO),
    "link da troca": (tasks.enviar_link_da_troca_de_email, NOVO),
    "troca pedida": (tasks.enviar_aviso_de_troca_pedida, ANTIGO),
    "troca concluida": (tasks.enviar_aviso_de_troca_concluida, ANTIGO),
}
PASSAGEIRAS = [
    smtplib.SMTPServerDisconnected("caiu"),
    smtplib.SMTPResponseException(451, b"tente depois"),
    TimeoutError("demorou"),
    ConnectionRefusedError("fora"),
]


def _preparar(caso: str) -> str:
    """Deixa a mensagem pronta para sair e devolve o ID que a tarefa recebe."""
    if caso == "verificacao":
        return str(criar_diretor("caio", Situacao.AGUARDANDO_VERIFICACAO).id)
    bia = criar_diretor("bia")
    if caso in ("recuperacao", "nome corrigido"):
        return str(bia.id)
    correcao.pedir_troca_pelo_servidor(nome_de_usuario="bia", email=NOVO)
    troca = TrocaDeEmail.objects.get()
    if caso == "troca concluida":
        troca.encerrar(SituacaoDaTroca.CONFIRMADA, timezone.now(), email_anterior=ANTIGO)
        troca.save()
    return str(troca.id)


def _como_o_worker(tarefa: Any, item_id: str) -> Any:
    """Nos testes, o Celery relança o erro antes de tentar de novo; aqui ele age como no worker."""
    conf = tarefa.app.conf
    propaga = conf.task_eager_propagates
    conf.task_eager_propagates = False
    try:
        return tarefa.apply(args=[item_id])
    finally:
        conf.task_eager_propagates = propaga


def _servidor(falhas: Sequence[Exception]) -> Any:
    """Falha com cada erro da lista, na ordem, e depois entrega."""
    entregar = EmailMultiAlternatives.send
    restantes = list(falhas)

    def enviar(mensagem: EmailMultiAlternatives, *args: Any, **kwargs: Any) -> int:
        if restantes:
            raise restantes.pop(0)
        return entregar(mensagem, *args, **kwargs)

    return mock.patch.object(EmailMultiAlternatives, "send", autospec=True, side_effect=enviar)


@pytest.mark.django_db
@pytest.mark.parametrize("caso", CASOS)
def test_a_falha_passageira_e_tentada_de_novo_e_sai_um_email_so(caso: str) -> None:
    tarefa, destino = CASOS[caso]
    item_id = _preparar(caso)
    mail.outbox.clear()

    with _servidor(PASSAGEIRAS) as envio:
        assert _como_o_worker(tarefa, item_id).successful()

    assert envio.call_count == 5
    assert [m.to for m in mail.outbox] == [[destino]]


@pytest.mark.django_db
@pytest.mark.parametrize("caso", CASOS)
def test_depois_de_cinco_tentativas_desiste(caso: str) -> None:
    tarefa, _ = CASOS[caso]
    item_id = _preparar(caso)

    with _servidor([smtplib.SMTPServerDisconnected("caiu")] * 9) as envio:
        assert _como_o_worker(tarefa, item_id).failed()

    assert envio.call_count == 5
    assert (tarefa.retry_backoff, tarefa.retry_backoff_max) == (60, 60 * 60)


@pytest.mark.django_db
@pytest.mark.parametrize("caso", CASOS)
def test_o_que_falha_depois_do_envio_nao_manda_de_novo(caso: str) -> None:
    """Uma falha de rede que não é a do envio, com o e-mail já entregue."""
    tarefa, _ = CASOS[caso]
    item_id = _preparar(caso)
    mail.outbox.clear()
    original = correio.enviar

    def enviar_e_cair(**kwargs: Any) -> None:
        original(**kwargs)
        raise ConnectionResetError

    with mock.patch.object(correio, "enviar", side_effect=enviar_e_cair):
        assert _como_o_worker(tarefa, item_id).failed()

    assert len(mail.outbox) == 1


@pytest.mark.django_db
def test_um_erro_que_nao_e_passageiro_nao_e_tentado_de_novo() -> None:
    tarefa, _ = CASOS["recuperacao"]
    item_id = _preparar("recuperacao")

    with _servidor([ValueError("defeito")]) as envio:
        assert _como_o_worker(tarefa, item_id).failed()

    assert envio.call_count == 1


@pytest.mark.django_db
def test_a_nova_tentativa_confere_de_novo_se_ainda_deve_sair() -> None:
    """A conta é desativada na espera: a mensagem que ainda não saiu não sai mais."""
    item_id = _preparar("nome corrigido")
    mail.outbox.clear()

    def desativar_e_cair(*_: Any, **__: Any) -> None:
        Usuario.objects.update(situacao=Situacao.INATIVO)
        raise smtplib.SMTPServerDisconnected

    with mock.patch.object(EmailMultiAlternatives, "send", side_effect=desativar_e_cair) as envio:
        assert _como_o_worker(tasks.enviar_email_de_nome_corrigido, item_id).successful()

    assert envio.call_count == 1


def _rodar_juntas(funcao: Callable[[], None]) -> list[BaseException]:
    largada = threading.Barrier(2)
    erros: list[BaseException] = []

    def rodar() -> None:
        try:
            largada.wait(timeout=30)
            funcao()
        except BaseException as erro:
            erros.append(erro)
        finally:
            connection.close()

    threads = [threading.Thread(target=rodar) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)
    return erros


@pytest.mark.django_db(transaction=True)
def test_a_nova_tentativa_e_a_rotina_ao_mesmo_tempo_avisam_uma_vez() -> None:
    troca = TrocaDeEmail.objects.get(pk=_preparar("troca concluida"))
    mail.outbox.clear()

    assert _rodar_juntas(lambda: emails.avisar_troca_concluida(troca.id)) == []

    assert [m.to for m in mail.outbox] == [[ANTIGO]]
    troca.refresh_from_db()
    assert troca.email_anterior == ""
