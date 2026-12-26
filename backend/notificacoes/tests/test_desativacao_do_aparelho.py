"""O fim da sessão do aplicativo desativa o aparelho de push na mesma transação (RF-161; ADR-003)."""

import uuid

import pytest
from django.test import override_settings
from rest_framework.test import APIClient

from acesso import public as acesso
from kernel import events
from notificacoes import handlers
from notificacoes.models import AparelhoDePush, MotivoDaDesativacao
from notificacoes.services import aparelhos
from notificacoes.tests.provedor_de_push_falso import ProvedorDePushFalso
from tests.apoio import SENHA, Usuario

pytestmark = pytest.mark.django_db

ENTRAR_NO_APP = "/api/v1/acesso/app/sessao/"


def _com_aparelho(usuario: Usuario) -> tuple[APIClient, uuid.UUID]:
    resposta = APIClient().post(
        ENTRAR_NO_APP,
        {
            "identificador": usuario.nome_de_usuario,
            "senha": SENHA,
            "aparelho": {"instalacao_id": str(uuid.uuid4()), "plataforma": "ANDROID", "modelo": "Pixel 8"},
        },
    )
    cliente = APIClient()
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {resposta.json()['token_de_acesso']}")
    sessao_id = uuid.UUID(resposta.json()["sessao"]["id"])
    assert (
        cliente.post(
            "/api/v1/notificacoes/aparelhos/", {"token_de_push": "fcm:do-celular", "plataforma": "ANDROID"}
        ).status_code
        == 204
    )
    return cliente, sessao_id


def test_ca10_sair_desativa_o_aparelho_apaga_o_token_e_mantem_a_linha(diretor: Usuario) -> None:
    cliente, sessao_id = _com_aparelho(diretor)

    assert cliente.delete(ENTRAR_NO_APP).status_code == 204

    aparelho = AparelhoDePush.objects.get(sessao_id=sessao_id)
    assert (aparelho.token_de_push, aparelho.motivo_da_desativacao) == (
        "",
        MotivoDaDesativacao.SESSAO_ENCERRADA,
    )
    assert aparelho.desativado_em is not None


def test_ca07_um_erro_ao_desativar_o_aparelho_desfaz_o_encerramento_da_sessao(
    diretor: Usuario, monkeypatch: pytest.MonkeyPatch
) -> None:
    cliente, sessao_id = _com_aparelho(diretor)

    def quebra(sessao_id: uuid.UUID, **_: object) -> int:
        raise RuntimeError("falha ao desativar")

    monkeypatch.setattr(aparelhos, "desativar_da_sessao", quebra)

    resposta = cliente.delete(ENTRAR_NO_APP)

    assert resposta.status_code == 500

    assert cliente.get(ENTRAR_NO_APP).status_code == 200
    assert AparelhoDePush.objects.get(sessao_id=sessao_id).desativado_em is None


def test_ca29_o_tratador_so_desativa_e_nao_publica_outro_evento(
    diretor: Usuario, monkeypatch: pytest.MonkeyPatch
) -> None:
    _, sessao_id = _com_aparelho(diretor)
    publicados: list[object] = []
    monkeypatch.setattr(events, "publish", publicados.append)

    handlers.ao_encerrar_sessao_do_aplicativo(
        acesso.SessaoDoAplicativoEncerrada(sessao_id=sessao_id, usuario_id=diretor.id)
    )

    assert publicados == []
    assert AparelhoDePush.objects.get(sessao_id=sessao_id).desativado_em is not None


def test_ca10_encerrar_de_novo_nao_muda_o_aparelho_ja_desativado(diretor: Usuario) -> None:
    cliente, sessao_id = _com_aparelho(diretor)
    cliente.delete(ENTRAR_NO_APP)
    antes = AparelhoDePush.objects.get(sessao_id=sessao_id).desativado_em

    handlers.ao_encerrar_sessao_do_aplicativo(
        acesso.SessaoDoAplicativoEncerrada(sessao_id=sessao_id, usuario_id=diretor.id)
    )

    assert AparelhoDePush.objects.get(sessao_id=sessao_id).desativado_em == antes


def test_ca29_o_tratador_nao_chama_o_provedor_de_push(diretor: Usuario) -> None:
    ProvedorDePushFalso.reiniciar()
    cliente, sessao_id = _com_aparelho(diretor)

    with override_settings(PROVEDOR_DE_PUSH="notificacoes.tests.provedor_de_push_falso.ProvedorDePushFalso"):
        assert cliente.delete(ENTRAR_NO_APP).status_code == 204

    assert ProvedorDePushFalso.pedidos == []
    assert AparelhoDePush.objects.get(sessao_id=sessao_id).desativado_em is not None
