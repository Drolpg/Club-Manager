"""Uma sessão do aplicativo ativa por instalação e o limite de sessões por usuário (CA-23, CA-24)."""

import uuid
from datetime import UTC, datetime

import pytest
from django.db import IntegrityError, transaction

from acesso.domain import token_de_acesso
from acesso.models import ModoDeEntrada, MotivoDoEncerramento, Plataforma, SessaoDoAplicativo, Usuario

pytestmark = pytest.mark.django_db

AGORA = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)


def _sessao(usuario: Usuario, instalacao_id: uuid.UUID, **campos: object) -> SessaoDoAplicativo:
    return SessaoDoAplicativo.objects.create(
        usuario=usuario,
        token_hash=token_de_acesso.hash_do_token(token_de_acesso.gerar()),
        instalacao_id=instalacao_id,
        plataforma=Plataforma.ANDROID,
        modelo="Pixel 8",
        modo=ModoDeEntrada.SENHA,
        criada_em=AGORA,
        ultimo_uso_em=AGORA,
        **campos,
    )


def test_ca23_o_banco_recusa_duas_sessoes_ativas_na_mesma_instalacao(
    diretor: Usuario, admin: Usuario
) -> None:
    instalacao = uuid.uuid4()
    _sessao(diretor, instalacao)

    with pytest.raises(IntegrityError), transaction.atomic():
        _sessao(admin, instalacao)


def test_sessao_encerrada_nao_ocupa_a_instalacao(diretor: Usuario) -> None:
    instalacao = uuid.uuid4()
    _sessao(diretor, instalacao, encerrada_em=AGORA, motivo_do_encerramento=MotivoDoEncerramento.SAIDA)

    _sessao(diretor, instalacao)

    assert SessaoDoAplicativo.objects.filter(instalacao_id=instalacao).count() == 2


def test_o_banco_recusa_encerramento_sem_motivo(diretor: Usuario) -> None:
    with pytest.raises(IntegrityError), transaction.atomic():
        _sessao(diretor, uuid.uuid4(), encerrada_em=AGORA)


def test_o_banco_recusa_motivo_sem_encerramento(diretor: Usuario) -> None:
    with pytest.raises(IntegrityError), transaction.atomic():
        _sessao(diretor, uuid.uuid4(), motivo_do_encerramento=MotivoDoEncerramento.SAIDA)


def test_encerrar_preenche_quando_e_por_que(diretor: Usuario) -> None:
    sessao = _sessao(diretor, uuid.uuid4())

    mudou = sessao.encerrar(agora=AGORA, motivo=MotivoDoEncerramento.SAIDA)

    assert mudou is True
    assert sessao.encerrada_em == AGORA
    assert sessao.motivo_do_encerramento == MotivoDoEncerramento.SAIDA


def test_encerrar_de_novo_nao_muda_nada(diretor: Usuario) -> None:
    sessao = _sessao(diretor, uuid.uuid4())
    sessao.encerrar(agora=AGORA, motivo=MotivoDoEncerramento.SAIDA)

    mudou = sessao.encerrar(agora=datetime(2026, 4, 1, tzinfo=UTC), motivo=MotivoDoEncerramento.PRAZO_SEM_USO)

    assert mudou is False
    assert sessao.encerrada_em == AGORA
    assert sessao.motivo_do_encerramento == MotivoDoEncerramento.SAIDA


def test_vale_em_segue_o_prazo_sem_uso(diretor: Usuario) -> None:
    sessao = _sessao(diretor, uuid.uuid4())

    assert sessao.vale_em(datetime(2026, 4, 9, 12, 0, tzinfo=UTC))
    assert not sessao.vale_em(datetime(2026, 4, 9, 12, 0, 1, tzinfo=UTC))


def test_sessao_guarda_so_o_hash_do_token(diretor: Usuario) -> None:
    token = token_de_acesso.gerar()
    sessao = _sessao(diretor, uuid.uuid4())
    sessao.token_hash = token_de_acesso.hash_do_token(token)
    sessao.save(update_fields=["token_hash"])

    campos = [str(valor) for valor in SessaoDoAplicativo.objects.filter(pk=sessao.pk).values().get().values()]

    assert token not in campos
