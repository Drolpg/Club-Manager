"""Uma sessão do aplicativo ativa por instalação e o limite de sessões por usuário (CA-23, CA-24)."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from django.db import IntegrityError, transaction

from acesso.domain import sessao_do_aplicativo as regras
from acesso.domain import token_de_acesso
from acesso.models import ModoDeEntrada, MotivoDoEncerramento, Plataforma, SessaoDoAplicativo, Usuario
from acesso.services import sessao_do_aplicativo as servico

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


# Abertura pelo serviço: a instalação e o limite.


def _abrir(usuario: Usuario, instalacao: uuid.UUID, agora: datetime = AGORA) -> SessaoDoAplicativo:
    sessao, _ = servico.abrir(
        usuario=usuario,
        instalacao_id=instalacao,
        plataforma=Plataforma.ANDROID,
        modelo="Pixel 8",
        modo=ModoDeEntrada.SENHA,
        agora=agora,
    )
    return sessao


def _recarregada(sessao: SessaoDoAplicativo) -> SessaoDoAplicativo:
    return SessaoDoAplicativo.objects.get(pk=sessao.pk)


def test_ca23_novo_login_na_mesma_instalacao_encerra_a_anterior_do_mesmo_usuario(diretor: Usuario) -> None:
    instalacao = uuid.uuid4()
    anterior = _abrir(diretor, instalacao)

    nova = _abrir(diretor, instalacao, AGORA + timedelta(hours=1))

    anterior = _recarregada(anterior)
    assert anterior.motivo_do_encerramento == MotivoDoEncerramento.NOVO_LOGIN_NA_INSTALACAO
    assert anterior.encerrada_em == AGORA + timedelta(hours=1)
    assert _recarregada(nova).encerrada_em is None


def test_ca23_novo_login_na_mesma_instalacao_encerra_a_anterior_de_outro_usuario(
    diretor: Usuario, admin: Usuario
) -> None:
    instalacao = uuid.uuid4()
    do_diretor = _abrir(diretor, instalacao)

    _abrir(admin, instalacao)

    assert _recarregada(do_diretor).motivo_do_encerramento == MotivoDoEncerramento.NOVO_LOGIN_NA_INSTALACAO
    ativas = SessaoDoAplicativo.objects.filter(instalacao_id=instalacao, encerrada_em__isnull=True)
    assert [s.usuario_id for s in ativas] == [admin.id]


def test_sessao_vencida_na_mesma_instalacao_sai_por_prazo_sem_uso(diretor: Usuario) -> None:
    instalacao = uuid.uuid4()
    vencida = _abrir(diretor, instalacao)
    depois = AGORA + regras.PRAZO_SEM_USO + timedelta(days=1)

    _abrir(diretor, instalacao, depois)

    vencida = _recarregada(vencida)
    assert vencida.motivo_do_encerramento == MotivoDoEncerramento.PRAZO_SEM_USO
    assert vencida.encerrada_em == AGORA + regras.PRAZO_SEM_USO


def test_ca23_login_simultaneo_na_mesma_instalacao_repete_e_encerra_o_outro(
    diretor: Usuario, admin: Usuario, monkeypatch: pytest.MonkeyPatch
) -> None:
    instalacao = uuid.uuid4()
    do_admin = _abrir(admin, instalacao)
    original = servico._liberar_instalacao
    chamadas: list[int] = []

    def chega_atrasado(*args: object, **kwargs: object) -> None:
        # Na primeira vez, finge que o outro login ainda não tinha gravado a sessão dele.
        chamadas.append(1)
        if len(chamadas) > 1:
            original(*args, **kwargs)  # type: ignore[arg-type]

    monkeypatch.setattr(servico, "_liberar_instalacao", chega_atrasado)

    nova = _abrir(diretor, instalacao)

    assert len(chamadas) == 2
    assert _recarregada(do_admin).motivo_do_encerramento == MotivoDoEncerramento.NOVO_LOGIN_NA_INSTALACAO
    assert _recarregada(nova).encerrada_em is None


def test_ca24_no_limite_o_login_encerra_a_de_ultimo_uso_mais_antigo(diretor: Usuario) -> None:
    sessoes = [_abrir(diretor, uuid.uuid4(), AGORA + timedelta(hours=i)) for i in range(5)]

    nova = _abrir(diretor, uuid.uuid4(), AGORA + timedelta(hours=6))

    assert _recarregada(sessoes[0]).motivo_do_encerramento == MotivoDoEncerramento.LIMITE_DE_SESSOES
    assert all(_recarregada(s).encerrada_em is None for s in sessoes[1:])
    assert _recarregada(nova).encerrada_em is None
    assert SessaoDoAplicativo.objects.filter(usuario=diretor, encerrada_em__isnull=True).count() == 5


def test_ca24_o_limite_conta_so_as_sessoes_validas(diretor: Usuario) -> None:
    vencida = _abrir(diretor, uuid.uuid4(), AGORA - regras.PRAZO_SEM_USO - timedelta(days=1))
    validas = [_abrir(diretor, uuid.uuid4(), AGORA + timedelta(hours=i)) for i in range(4)]

    _abrir(diretor, uuid.uuid4(), AGORA + timedelta(hours=5))

    assert all(_recarregada(s).encerrada_em is None for s in validas)
    # A vencida não ocupa lugar no limite; fica para a tarefa diária.
    assert _recarregada(vencida).encerrada_em is None


def test_o_limite_de_um_usuario_nao_atinge_outro(diretor: Usuario, admin: Usuario) -> None:
    do_admin = [_abrir(admin, uuid.uuid4(), AGORA + timedelta(hours=i)) for i in range(5)]

    for i in range(5):
        _abrir(diretor, uuid.uuid4(), AGORA + timedelta(hours=10 + i))

    assert all(_recarregada(s).encerrada_em is None for s in do_admin)
