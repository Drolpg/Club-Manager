"""RN-042: o aviso que cita um nome corrigido perde o texto. É a única exceção à imutabilidade do aviso."""

import logging
import unicodedata
import uuid
from collections.abc import Iterator
from typing import Any
from unittest import mock

import pytest
from django.core import mail
from django.db import transaction
from rest_framework.test import APIClient

from acesso import public as acesso
from kernel import events
from notificacoes import public, tasks
from notificacoes.handlers import CADASTRO_CONCLUIDO, TEXTOS_DO_PUSH
from notificacoes.models import Notificacao, NotificacaoImutavel, SituacaoDoEmail
from notificacoes.services import email
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

RETIRADO = "Texto retirado porque um nome citado saiu ou foi corrigido. Abra o item para ver o que houve."
NOME = "José D'Ávila"


@pytest.fixture(autouse=True)
def _executar_na_hora_o_que_roda_depois_do_commit() -> Iterator[None]:
    with mock.patch("django.db.transaction.on_commit", side_effect=lambda funcao, **_: funcao()):
        yield


def _aviso(**extra: Any) -> Notificacao:
    dados: dict[str, Any] = {
        "destinatario_id": uuid.uuid7(),
        "tipo": CADASTRO_CONCLUIDO,
        "pede_acao": True,
        "titulo": "Novo diretor para classificar",
        "texto": f"{NOME} concluiu o cadastro.",
        "item_tipo": "cadastro_de_usuario",
        "item_id": uuid.uuid7(),
        "caminho": "/admin/usuarios/123",
        "chave": f"fato:{uuid.uuid7()}",
        "email_situacao": SituacaoDoEmail.ENVIADO,
    }
    dados.update(extra)
    return Notificacao.objects.create(**dados)


def _trocar(nome: str = NOME) -> None:
    events.publish(acesso.NomeDoUsuarioTrocado(usuario_id=uuid.uuid7(), nome_anterior=nome))


def _agora(aviso: Notificacao) -> dict[str, Any]:
    return dict(Notificacao.objects.filter(pk=aviso.pk).values().get())


def test_o_aviso_que_cita_o_nome_perde_so_o_texto() -> None:
    aviso = _aviso()
    antes = _agora(aviso)

    _trocar()

    assert _agora(aviso) == {**antes, "texto": RETIRADO}


def test_os_destaques_saem_junto_com_o_texto_que_repetiam() -> None:
    """RF-195: senão o e-mail ainda pendente mostraria um valor que o texto já não diz."""
    aviso = _aviso(destaques=[{"rotulo": "Valor", "valor": "R$ 80,00"}])

    _trocar()

    assert _agora(aviso)["destaques"] == []


def test_o_titulo_que_cita_o_nome_vira_o_nome_do_tipo() -> None:
    aviso = _aviso(titulo=f"Pedido de {NOME}", texto="Aguarda a sua decisão.")

    _trocar()

    depois = _agora(aviso)
    assert depois["titulo"] == TEXTOS_DO_PUSH[CADASTRO_CONCLUIDO].titulo
    assert depois["texto"] == RETIRADO


def test_o_titulo_de_um_tipo_que_o_sistema_nao_conhece_mais_fica_neutro() -> None:
    aviso = _aviso(tipo="teste.que_saiu", titulo=f"Pedido de {NOME}")

    _trocar()

    assert _agora(aviso)["titulo"] == "Aviso"


@pytest.mark.parametrize("texto", ["JOSÉ D'ÁVILA pagou.", "Pago por josé d'ávila, no prazo", f"({NOME})"])
def test_acha_o_nome_com_outras_maiusculas_e_com_pontuacao(texto: str) -> None:
    aviso = _aviso(texto=texto)

    _trocar()

    assert _agora(aviso)["texto"] == RETIRADO


@pytest.mark.parametrize("no_nome", ["NFC", "NFD"])
@pytest.mark.parametrize("no_aviso", ["NFC", "NFD"])
@pytest.mark.parametrize("campo", ["texto", "titulo"])
def test_acha_o_nome_com_o_acento_junto_ou_separado_da_letra(no_nome: Any, no_aviso: Any, campo: str) -> None:
    """Texto colado de um Mac ou iPhone traz o acento separado, e na tela os dois são iguais."""
    nome = "Beatriz Nóbrega"
    aviso = _aviso(**{campo: unicodedata.normalize(no_aviso, f"{nome} concluiu o cadastro.")})

    _trocar(unicodedata.normalize(no_nome, nome))

    depois = _agora(aviso)
    assert depois["texto"] == RETIRADO
    assert "brega" not in depois["titulo"]


def test_o_acento_separado_no_fim_nao_e_o_nome_sem_acento() -> None:
    aviso = _aviso(texto=unicodedata.normalize("NFD", "Joã pagou."))
    antes = _agora(aviso)

    _trocar("Joa")

    assert _agora(aviso) == antes


@pytest.mark.parametrize("texto", ["Vence nesta semana.", "Anabela pagou.", "Joana pagou.", "Aná pagou."])
def test_nome_curto_dentro_de_outra_palavra_nao_conta(texto: str) -> None:
    aviso = _aviso(texto=texto)
    antes = _agora(aviso)

    _trocar("Ana")

    assert _agora(aviso) == antes


def test_os_sinais_do_nome_nao_valem_como_curinga() -> None:
    aviso = _aviso(texto="Rui Paz concluiu o cadastro.")
    antes = _agora(aviso)

    _trocar("R_i%")

    assert _agora(aviso) == antes


@pytest.mark.parametrize("nome", ["", "   "])
def test_nome_vazio_nao_retira_nada(nome: str) -> None:
    aviso = _aviso()
    antes = _agora(aviso)

    _trocar(nome)

    assert _agora(aviso) == antes


def test_o_aviso_sobre_um_homonimo_tambem_perde_o_texto() -> None:
    avisos = [_aviso(), _aviso()]

    _trocar()

    assert [_agora(aviso)["texto"] for aviso in avisos] == [RETIRADO, RETIRADO]


def test_o_email_que_ainda_nao_saiu_usa_o_texto_novo(diretor: Usuario) -> None:
    with mock.patch.object(tasks.enviar_email, "delay"):
        public.notificar(
            tipo=CADASTRO_CONCLUIDO,
            destinatarios=[diretor.id],
            titulo=f"{NOME} aguarda",
            texto=f"{NOME} concluiu o cadastro.",
            item_tipo="cadastro_de_usuario",
            item_id=uuid.uuid7(),
            caminho="/admin/usuarios/123",
            chave="fato:1",
        )
    _trocar()
    mail.outbox.clear()

    email.enviar(Notificacao.objects.get(destinatario_id=diretor.id).id)

    [mensagem] = mail.outbox
    assert NOME not in f"{mensagem.subject} {mensagem.body}"
    assert RETIRADO in mensagem.body


def test_o_modelo_continua_recusando_a_mudanca_por_save() -> None:
    aviso = _aviso()
    _trocar()
    aviso.refresh_from_db()

    aviso.texto = "Outro texto"
    with pytest.raises(NotificacaoImutavel):
        aviso.save()


def test_se_a_correcao_se_desfaz_o_texto_continua() -> None:
    aviso = _aviso()

    with transaction.atomic():
        _trocar()
        transaction.set_rollback(True)

    assert NOME in _agora(aviso)["texto"]


def test_o_nome_nao_vai_para_o_log(caplog: pytest.LogCaptureFixture) -> None:
    _aviso()

    with caplog.at_level(logging.INFO):
        _trocar()

    assert NOME not in caplog.text


def test_corrigir_o_nome_pela_api_retira_o_texto_e_o_item_continua_no_lugar(
    client_admin: APIClient, admin: Usuario, diretor: Usuario
) -> None:
    aviso = _aviso(destinatario_id=admin.id, texto=f"{diretor.nome} concluiu o cadastro.", item_id=diretor.id)
    alheio = _aviso(destinatario_id=admin.id, texto="Outra pessoa concluiu o cadastro.")

    resposta = client_admin.post(f"/api/v1/acesso/usuarios/{diretor.id}/nome/", {"nome": "Beatriz Nóbrega"})

    assert resposta.status_code == 200, resposta.content
    caixa = {item["id"]: item for item in client_admin.get("/api/v1/notificacoes/").json()["itens"]}
    assert caixa[str(aviso.id)]["texto"] == RETIRADO
    assert caixa[str(aviso.id)]["caminho"] == aviso.caminho
    assert caixa[str(aviso.id)]["item_id"] == str(diretor.id)
    assert caixa[str(alheio.id)]["texto"] == "Outra pessoa concluiu o cadastro."
