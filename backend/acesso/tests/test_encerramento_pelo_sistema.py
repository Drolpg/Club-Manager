"""O sistema encerra as sessões do aplicativo: senha redefinida, usuário desativado e prazo sem uso.

CA-20 a CA-22, e a parte do CA-29 e do CA-31 destes encerramentos.
"""

import json
import logging
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any
from unittest import mock

import pytest
from celery.schedules import crontab
from django.conf import settings
from django.utils import timezone
from rest_framework.test import APIClient

import acesso.public
from acesso import tasks
from acesso.domain import sessao_do_aplicativo as regras
from acesso.models import ModoDeEntrada, MotivoDoEncerramento, Plataforma, SessaoDoAplicativo, Usuario
from acesso.services import senha
from acesso.services import sessao_do_aplicativo as servico
from acesso.services.senha import gerar_token_de_recuperacao
from acesso.tests.conftest import SENHA
from auditoria import public as auditoria
from kernel import events
from tests import apoio

pytestmark = pytest.mark.django_db

MINHAS = "/api/v1/acesso/sessoes-do-aplicativo/"
NOVA_SENHA = "outra-frase-bem-comprida"
AGORA = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)


def _abrir(usuario: Usuario, agora: datetime | None = None) -> tuple[SessaoDoAplicativo, str]:
    return servico.abrir(
        usuario=usuario,
        instalacao_id=uuid.uuid4(),
        plataforma=Plataforma.ANDROID,
        modelo="Pixel 8",
        modo=ModoDeEntrada.SENHA,
        agora=agora or timezone.now(),
    )


def _vale(token: str) -> bool:
    cliente = APIClient()
    cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return bool(cliente.get(MINHAS).status_code == 200)


def _encerramentos(usuario: Usuario) -> list[auditoria.Registro]:
    registros = auditoria.historico_do_item("usuario", usuario.id)
    return [r for r in registros if r.acao == "SESSAO_DO_APLICATIVO_ENCERRADA"]


@pytest.fixture
def publicados(tratadores_de_eventos: None) -> list[acesso.public.SessaoDoAplicativoEncerrada]:
    lista: list[acesso.public.SessaoDoAplicativoEncerrada] = []
    events.subscribe(acesso.public.SessaoDoAplicativoEncerrada, lista.append)
    return lista


# Senha redefinida.


@pytest.mark.parametrize("rota", ["/api/v1/acesso/senhas/redefinir/", "/api/v1/acesso/app/senhas/redefinir/"])
def test_ca20_redefinir_a_senha_pelo_site_ou_pelo_app_encerra_todas_as_sessoes_do_app(
    diretor: Usuario, admin: Usuario, rota: str, publicados: list[acesso.public.SessaoDoAplicativoEncerrada]
) -> None:
    sessoes = [_abrir(diretor) for _ in range(3)]
    _, do_admin = _abrir(admin)

    resposta = APIClient().post(rota, {"token": gerar_token_de_recuperacao(diretor), "senha": NOVA_SENHA})

    assert resposta.status_code == 204
    assert not any(_vale(token) for _, token in sessoes)
    assert _vale(do_admin)
    motivos = {s.motivo_do_encerramento for s in SessaoDoAplicativo.objects.filter(usuario=diretor)}
    assert motivos == {MotivoDoEncerramento.SENHA_REDEFINIDA}
    assert {r.ator_id for r in _encerramentos(diretor)} == {diretor.id}
    assert len(publicados) == 3


def test_ca20_o_encerramento_e_a_troca_de_senha_vao_juntos_na_mesma_transacao(
    diretor: Usuario, tratadores_de_eventos: None
) -> None:
    sessao, _ = _abrir(diretor)

    def quebra(evento: acesso.public.SessaoDoAplicativoEncerrada) -> None:
        raise RuntimeError("falha forçada depois do encerramento")

    events.subscribe(acesso.public.SessaoDoAplicativoEncerrada, quebra)

    with pytest.raises(RuntimeError):
        senha.redefinir(token=gerar_token_de_recuperacao(diretor), senha=NOVA_SENHA)

    diretor.refresh_from_db()
    assert diretor.check_password(SENHA)
    sessao.refresh_from_db()
    assert sessao.encerrada_em is None


# Desativação e reativação.


def test_ca21_desativar_encerra_todas_e_reativar_nao_reabre(
    diretor: Usuario, admin: Usuario, publicados: list[acesso.public.SessaoDoAplicativoEncerrada]
) -> None:
    sessoes = [_abrir(diretor) for _ in range(2)]
    admin_no_site = apoio.cliente_de(admin)

    assert admin_no_site.post(f"/api/v1/acesso/usuarios/{diretor.id}/desativar/").status_code == 200

    motivos = {s.motivo_do_encerramento for s in SessaoDoAplicativo.objects.filter(usuario=diretor)}
    assert motivos == {MotivoDoEncerramento.USUARIO_DESATIVADO}
    assert {r.ator_id for r in _encerramentos(diretor)} == {admin.id}
    assert len(publicados) == 2

    assert admin_no_site.post(f"/api/v1/acesso/usuarios/{diretor.id}/reativar/").status_code == 200

    assert not any(_vale(token) for _, token in sessoes)
    assert not SessaoDoAplicativo.objects.filter(usuario=diretor, encerrada_em__isnull=True).exists()
    login = APIClient().post(
        "/api/v1/acesso/app/sessao/",
        {
            "identificador": "bia",
            "senha": SENHA,
            "aparelho": {"instalacao_id": str(uuid.uuid4()), "plataforma": "ANDROID", "modelo": "Pixel 8"},
        },
    )
    assert login.status_code == 200
    assert _vale(login.json()["token_de_acesso"])


# Prazo sem uso.


def test_ca22_a_tarefa_encerra_so_as_vencidas_na_data_do_vencimento(
    diretor: Usuario, publicados: list[acesso.public.SessaoDoAplicativoEncerrada]
) -> None:
    vencidas = [_abrir(diretor, AGORA - regras.PRAZO_SEM_USO - timedelta(days=d))[0] for d in (1, 5)]
    no_limite, _ = _abrir(diretor, AGORA - regras.PRAZO_SEM_USO)
    recente, _ = _abrir(diretor, AGORA - timedelta(days=1))

    encerradas = servico.encerrar_vencidas(agora=AGORA)

    assert encerradas == 2
    for sessao in vencidas:
        sessao.refresh_from_db()
        assert sessao.motivo_do_encerramento == MotivoDoEncerramento.PRAZO_SEM_USO
        assert sessao.encerrada_em == sessao.ultimo_uso_em + regras.PRAZO_SEM_USO
    for sessao in (no_limite, recente):
        sessao.refresh_from_db()
        assert sessao.encerrada_em is None
    assert sorted(e.sessao_id for e in publicados) == sorted(s.id for s in vencidas)
    assert {r.ator_id for r in _encerramentos(diretor)} == {None}


def test_ca22_rodar_a_tarefa_de_novo_nao_repete_nada(
    diretor: Usuario, publicados: list[acesso.public.SessaoDoAplicativoEncerrada]
) -> None:
    _abrir(diretor, AGORA - regras.PRAZO_SEM_USO - timedelta(days=1))

    primeira = servico.encerrar_vencidas(agora=AGORA)
    segunda = servico.encerrar_vencidas(agora=AGORA + timedelta(hours=1))

    assert (primeira, segunda) == (1, 0)
    assert len(publicados) == 1
    assert len(_encerramentos(diretor)) == 1


def test_a_tarefa_usa_uma_transacao_por_sessao(diretor: Usuario, tratadores_de_eventos: None) -> None:
    primeira, segunda = sorted(
        (_abrir(diretor, AGORA - regras.PRAZO_SEM_USO - timedelta(days=d))[0] for d in (1, 2)),
        key=lambda s: s.id,
    )

    def quebra_na_segunda(evento: acesso.public.SessaoDoAplicativoEncerrada) -> None:
        if evento.sessao_id == segunda.id:
            raise RuntimeError("tratador com erro")

    events.subscribe(acesso.public.SessaoDoAplicativoEncerrada, quebra_na_segunda)

    with pytest.raises(RuntimeError):
        servico.encerrar_vencidas(agora=AGORA)

    primeira.refresh_from_db()
    segunda.refresh_from_db()
    assert primeira.motivo_do_encerramento == MotivoDoEncerramento.PRAZO_SEM_USO
    assert segunda.encerrada_em is None


def test_a_tarefa_do_celery_chama_o_servico_com_o_relogio(diretor: Usuario) -> None:
    sessao, _ = _abrir(diretor, AGORA - regras.PRAZO_SEM_USO - timedelta(days=1))

    with mock.patch("django.utils.timezone.now", return_value=AGORA):
        resultado = tasks.encerrar_sessoes_vencidas()

    assert resultado == 1
    sessao.refresh_from_db()
    assert sessao.motivo_do_encerramento == MotivoDoEncerramento.PRAZO_SEM_USO


def test_a_tarefa_esta_na_agenda_as_02h45() -> None:
    # O Celery lê a agenda desta configuração (conferido em `tests/test_contract.py`).
    entrada: dict[str, Any] = settings.CELERY_BEAT_SCHEDULE["acesso.encerrar_sessoes_vencidas"]

    assert entrada["task"] == "acesso.encerrar_sessoes_vencidas"
    assert entrada["schedule"] == crontab(minute=45, hour=2)


# O segredo nos encerramentos pelo sistema.


def test_ca29_nenhum_encerramento_pelo_sistema_leva_o_token_ou_o_hash(
    diretor: Usuario, admin: Usuario, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG)
    vencida, de_vencida = _abrir(diretor, timezone.now() - regras.PRAZO_SEM_USO - timedelta(days=1))
    ativa, de_ativa = _abrir(diretor)

    servico.encerrar_vencidas()
    apoio.cliente_de(admin).post(f"/api/v1/acesso/usuarios/{diretor.id}/desativar/")

    texto = json.dumps([r.dados for r in _encerramentos(diretor)]) + caplog.text
    for sessao, token in ((vencida, de_vencida), (ativa, de_ativa)):
        assert token not in texto
        assert sessao.token_hash not in texto
    assert len(_encerramentos(diretor)) == 2
