"""A preferência de push e a decisão de cada envio no registro da notificação (RF-159, RF-032; ADR-024).

Desligar o push dispensa todo push, inclusive o do que pede ação; o registro, a caixa e o e-mail continuam
como no M4. Sem o provedor configurado, o push fica dispensado e nada mais muda.
"""

import uuid
from collections.abc import Iterator
from typing import Any

import pytest
from django.test import override_settings
from rest_framework.test import APIClient

from notificacoes import public, tipos
from notificacoes.models import EnvioDePush, MotivoDoPush, Notificacao, SituacaoDoEmail, SituacaoDoPush
from notificacoes.services import aparelhos, preferencias
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

BASE = "/api/v1/notificacoes/preferencias/"
PEDE_ACAO = "teste.push_pede_acao"
INFORMATIVO = "teste.push_informativo"
TEXTO = public.TextoDoPush("Aviso de teste", "Um aviso de teste chegou.")
COM_PROVEDOR = override_settings(PROVEDOR_DE_PUSH="notificacoes.tests.provedor_qualquer.Provedor")


@pytest.fixture(autouse=True)
def _tipos_com_push() -> Iterator[None]:
    tipos.registrar_tipo(PEDE_ACAO, pede_acao=True, descricao="Pede ação.", push=TEXTO)
    tipos.registrar_tipo(INFORMATIVO, pede_acao=False, descricao="Informa.", push=TEXTO)
    try:
        yield
    finally:
        tipos.remover_para_testes(PEDE_ACAO)
        tipos.remover_para_testes(INFORMATIVO)


def _aparelho(usuario: Usuario, entrega: str | None = None) -> None:
    sessao_id = uuid.uuid7()
    aparelhos.registrar(
        usuario_id=usuario.id,
        sessao_id=sessao_id,
        token_de_push=entrega or f"fcm:{sessao_id}",
        plataforma="ANDROID",
    )


def _notificar(tipo: str, usuario: Usuario, chave: str = "fato:1") -> int:
    return public.notificar(
        tipo=tipo,
        destinatarios=[usuario.id],
        titulo="Título da caixa",
        texto="Texto da caixa",
        item_tipo="usuario",
        item_id=usuario.id,
        caminho="/",
        chave=chave,
    )


def _envios() -> list[tuple[str, str]]:
    return sorted(EnvioDePush.objects.values_list("situacao", "motivo"))


def test_ca18_o_push_nasce_ligado(client_diretor: APIClient) -> None:
    assert client_diretor.get(BASE).json()["push"] is True


@pytest.mark.parametrize("tipo", [PEDE_ACAO, INFORMATIVO])
def test_ca18_push_desligado_dispensa_todo_push_e_mantem_o_registro_e_o_email(
    diretor: Usuario, tipo: str
) -> None:
    _aparelho(diretor)
    preferencias.alterar(diretor.id, push=False)

    with COM_PROVEDOR:
        assert _notificar(tipo, diretor) == 1

    assert _envios() == [(SituacaoDoPush.DISPENSADO, MotivoDoPush.PUSH_DESLIGADO)]
    assert Notificacao.objects.get().email_situacao == SituacaoDoEmail.PENDENTE


def test_ca16_sem_provedor_configurado_o_push_fica_dispensado(diretor: Usuario) -> None:
    _aparelho(diretor)

    _notificar(INFORMATIVO, diretor)

    assert _envios() == [(SituacaoDoPush.DISPENSADO, MotivoDoPush.PROVEDOR_NAO_CONFIGURADO)]


def test_ca11_com_provedor_nasce_um_envio_pendente_por_aparelho_ativo(diretor: Usuario) -> None:
    _aparelho(diretor)
    _aparelho(diretor)

    with COM_PROVEDOR:
        _notificar(PEDE_ACAO, diretor)

    assert _envios() == [(SituacaoDoPush.PENDENTE, ""), (SituacaoDoPush.PENDENTE, "")]


def test_ca13_sem_aparelho_ativo_nao_ha_envio_e_aparelho_novo_nao_recebe_o_antigo(diretor: Usuario) -> None:
    with COM_PROVEDOR:
        _notificar(INFORMATIVO, diretor, chave="antes")
        _aparelho(diretor)
        _notificar(INFORMATIVO, diretor, chave="depois")

    assert EnvioDePush.objects.get().notificacao.chave == "depois"


def test_ca12_o_mesmo_fato_duas_vezes_nao_cria_outro_envio(diretor: Usuario) -> None:
    _aparelho(diretor)

    with COM_PROVEDOR:
        _notificar(INFORMATIVO, diretor)
        _notificar(INFORMATIVO, diretor)

    assert EnvioDePush.objects.count() == 1


def test_tipo_sem_texto_do_push_com_aparelho_ativo_e_erro_de_programacao(diretor: Usuario) -> None:
    sem_texto = "teste.push_sem_texto"
    tipos.registrar_tipo(sem_texto, pede_acao=False, descricao="Sem texto do push.")
    _aparelho(diretor)
    try:
        with pytest.raises(ValueError, match="push"):
            _notificar(sem_texto, diretor)
    finally:
        tipos.remover_para_testes(sem_texto)


def test_ca19_o_put_so_com_as_chaves_do_site_nao_muda_o_push(client_diretor: APIClient) -> None:
    client_diretor.put(BASE, {"push": False})

    resposta = client_diretor.put(BASE, {"aviso_na_tela": False, "email_informativos": False})

    assert resposta.status_code == 200
    assert resposta.json() == {"aviso_na_tela": False, "email_informativos": False, "push": False}


def test_ca19_o_put_com_o_push_junto_das_chaves_do_site_muda_as_tres(client_diretor: APIClient) -> None:
    corpo = {"aviso_na_tela": False, "email_informativos": True, "push": False}

    resposta = client_diretor.put(BASE, corpo)

    assert resposta.status_code == 200
    assert resposta.json() == corpo
    assert client_diretor.get(BASE).json() == corpo


@pytest.mark.parametrize("valor", ["nao", 0, None])
def test_ca19_push_que_nao_e_booleano_e_recusado(client_diretor: APIClient, valor: Any) -> None:
    resposta = client_diretor.put(BASE, {"push": valor})

    assert resposta.status_code == 400
    assert resposta.json()["error"]["code"] == "VALIDATION_ERROR"
    assert client_diretor.get(BASE).json()["push"] is True
