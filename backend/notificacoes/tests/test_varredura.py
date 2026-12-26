"""A varredura retoma os envios que a fila perdeu, no push e no e-mail (RNF-10; ADR-006, ADR-024).

Pendente há mais de 30 minutos volta para a fila. O push e o e-mail dos informativos com um dia ou mais falham
sem sair; o e-mail do que pede ação sempre volta.
"""

import uuid
from collections.abc import Iterator
from datetime import timedelta
from unittest import mock

import pytest
from django.conf import settings
from django.core import mail
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from notificacoes import public, tasks, tipos
from notificacoes.models import (
    AparelhoDePush,
    EnvioDePush,
    MotivoDoPush,
    Notificacao,
    SituacaoDoEmail,
    SituacaoDoPush,
)
from notificacoes.services import aparelhos, varredura
from notificacoes.tests.provedor_de_push_falso import ProvedorDePushFalso
from tests.apoio import SENHA, Usuario

pytestmark = pytest.mark.django_db

PEDE_ACAO = "teste.varredura_pede_acao"
INFORMATIVO = "teste.varredura_informativo"
TEXTO = public.TextoDoPush("Aviso de teste", "Um aviso de teste chegou.")


@pytest.fixture(autouse=True)
def _provedor_e_tipos() -> Iterator[None]:
    ProvedorDePushFalso.reiniciar()
    tipos.registrar_tipo(PEDE_ACAO, pede_acao=True, descricao="Pede ação.", push=TEXTO)
    tipos.registrar_tipo(INFORMATIVO, pede_acao=False, descricao="Informa.", push=TEXTO)
    try:
        with override_settings(
            PROVEDOR_DE_PUSH="notificacoes.tests.provedor_de_push_falso.ProvedorDePushFalso"
        ):
            yield
    finally:
        tipos.remover_para_testes(PEDE_ACAO)
        tipos.remover_para_testes(INFORMATIVO)


def _aparelho(usuario: Usuario) -> AparelhoDePush:
    resposta = APIClient().post(
        "/api/v1/acesso/app/sessao/",
        {
            "identificador": usuario.nome_de_usuario,
            "senha": SENHA,
            "aparelho": {"instalacao_id": str(uuid.uuid4()), "plataforma": "ANDROID", "modelo": "Pixel 8"},
        },
    )
    sessao_id = uuid.UUID(resposta.json()["sessao"]["id"])
    aparelhos.registrar(
        usuario_id=usuario.id, sessao_id=sessao_id, token_de_push=f"fcm:{sessao_id}", plataforma="ANDROID"
    )
    return AparelhoDePush.objects.ativos().get(sessao_id=sessao_id)


def _notificacao(
    usuario: Usuario, tipo: str, idade: timedelta, email: str = SituacaoDoEmail.PENDENTE
) -> Notificacao:
    """Uma notificação criada há `idade`, como se a fila tivesse perdido os envios dela."""
    notificacao = Notificacao.objects.create(
        destinatario_id=usuario.id,
        tipo=tipo,
        pede_acao=tipos.obter(tipo).pede_acao,
        titulo="Título",
        texto="Texto",
        item_tipo="usuario",
        item_id=usuario.id,
        caminho="/",
        chave=f"fato:{uuid.uuid7()}",
        email_situacao=email,
    )
    Notificacao.objects.filter(pk=notificacao.pk).update(criada_em=timezone.now() - idade)
    return notificacao


def _envio_pendente(usuario: Usuario, tipo: str, idade: timedelta) -> EnvioDePush:
    notificacao = _notificacao(usuario, tipo, idade, email=SituacaoDoEmail.DISPENSADO)
    return EnvioDePush.objects.create(
        notificacao=notificacao,
        aparelho=_aparelho(usuario),
        situacao=SituacaoDoPush.PENDENTE,
        criado_em=timezone.now() - idade,
    )


def test_push_pendente_ha_mais_de_meia_hora_volta_para_a_fila_e_sai_uma_vez(diretor: Usuario) -> None:
    envio = _envio_pendente(diretor, INFORMATIVO, timedelta(minutes=31))

    varredura.varrer()
    varredura.varrer()

    envio.refresh_from_db()
    assert envio.situacao == SituacaoDoPush.ENVIADO
    assert len(ProvedorDePushFalso.pedidos) == 1


def test_pendente_recente_nao_e_tocado(diretor: Usuario) -> None:
    envio = _envio_pendente(diretor, INFORMATIVO, timedelta(minutes=10))
    notificacao = _notificacao(diretor, INFORMATIVO, timedelta(minutes=10))
    mail.outbox.clear()

    varredura.varrer()

    envio.refresh_from_db()
    notificacao.refresh_from_db()
    assert envio.situacao == SituacaoDoPush.PENDENTE
    assert notificacao.email_situacao == SituacaoDoEmail.PENDENTE
    assert ProvedorDePushFalso.pedidos == []
    assert mail.outbox == []


@pytest.mark.parametrize("tipo", [PEDE_ACAO, INFORMATIVO])
def test_push_pendente_ha_um_dia_falha_sem_sair(diretor: Usuario, tipo: str) -> None:
    envio = _envio_pendente(diretor, tipo, timedelta(hours=24))

    varredura.varrer()
    varredura.varrer()

    envio.refresh_from_db()
    assert (envio.situacao, envio.motivo) == (SituacaoDoPush.FALHOU, MotivoDoPush.FORA_DO_PRAZO)
    assert ProvedorDePushFalso.pedidos == []


def test_email_pendente_ha_mais_de_meia_hora_volta_para_a_fila(diretor: Usuario) -> None:
    notificacao = _notificacao(diretor, INFORMATIVO, timedelta(minutes=45))
    mail.outbox.clear()

    varredura.varrer()
    varredura.varrer()

    notificacao.refresh_from_db()
    assert notificacao.email_situacao == SituacaoDoEmail.ENVIADO
    assert len(mail.outbox) == 1


def test_email_informativo_pendente_ha_um_dia_falha_sem_sair(diretor: Usuario) -> None:
    notificacao = _notificacao(diretor, INFORMATIVO, timedelta(hours=24))
    mail.outbox.clear()

    varredura.varrer()

    notificacao.refresh_from_db()
    assert notificacao.email_situacao == SituacaoDoEmail.FALHOU
    assert mail.outbox == []


def test_email_do_que_pede_acao_volta_mesmo_depois_de_um_dia(diretor: Usuario) -> None:
    notificacao = _notificacao(diretor, PEDE_ACAO, timedelta(days=3))
    mail.outbox.clear()

    varredura.varrer()

    notificacao.refresh_from_db()
    assert notificacao.email_situacao == SituacaoDoEmail.ENVIADO
    assert len(mail.outbox) == 1


def test_a_rodada_tem_um_teto_por_canal_e_o_resto_fica_para_a_seguinte(
    diretor: Usuario, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(varredura, "LIMITE_POR_RODADA", 2)
    for _ in range(3):
        _notificacao(diretor, INFORMATIVO, timedelta(hours=30))

    primeira = varredura.varrer()
    segunda = varredura.varrer()

    assert (primeira.emails_falhos, segunda.emails_falhos) == (2, 1)
    assert not Notificacao.objects.filter(email_situacao=SituacaoDoEmail.PENDENTE).exists()


def test_a_varredura_esta_na_agenda_a_cada_quinze_minutos() -> None:
    assert settings.CELERY_BEAT_SCHEDULE["notificacoes.varrer_envios_pendentes"] == {
        "task": "notificacoes.varrer_envios_pendentes",
        "schedule": 15 * 60,
    }


def test_a_tarefa_so_chama_o_servico() -> None:
    with mock.patch("notificacoes.services.varredura.varrer") as varrer:
        tasks.varrer_envios_pendentes.delay()

    varrer.assert_called_once_with()


def test_o_resultado_traz_so_contagens(diretor: Usuario) -> None:
    _envio_pendente(diretor, INFORMATIVO, timedelta(hours=25))

    resultado = varredura.varrer()

    assert (
        resultado.push_repostos,
        resultado.push_falhos,
        resultado.emails_repostos,
        resultado.emails_falhos,
    ) == (
        0,
        1,
        0,
        0,
    )
