"""O aparelho de push e o envio de push: o que o banco garante e como o estado muda (RN-029, RF-161)."""

import uuid
from datetime import UTC, datetime
from typing import Any

import pytest
from django.db import IntegrityError, transaction

from notificacoes.models import (
    AparelhoDePush,
    EnvioDePush,
    MotivoDaDesativacao,
    MotivoDoPush,
    Notificacao,
    Plataforma,
    RegistroDePushPermanente,
    SituacaoDoEmail,
    SituacaoDoPush,
)

pytestmark = pytest.mark.django_db

AGORA = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)


def _aparelho(entrega: str = "entrega-a", sessao_id: uuid.UUID | None = None, **extra: Any) -> AparelhoDePush:
    return AparelhoDePush.objects.create(
        usuario_id=extra.pop("usuario_id", uuid.uuid7()),
        sessao_id=sessao_id or uuid.uuid7(),
        token_de_push=entrega,
        plataforma=Plataforma.ANDROID,
        registrado_em=AGORA,
        **extra,
    )


def _notificacao() -> Notificacao:
    return Notificacao.objects.create(
        destinatario_id=uuid.uuid7(),
        tipo="teste.fato",
        pede_acao=False,
        titulo="Título",
        texto="Texto",
        item_tipo="usuario",
        item_id=uuid.uuid7(),
        caminho="/",
        chave=f"fato:{uuid.uuid7()}",
        email_situacao=SituacaoDoEmail.DISPENSADO,
    )


def _envio(**extra: Any) -> EnvioDePush:
    return EnvioDePush.objects.create(
        notificacao=extra.pop("notificacao", None) or _notificacao(),
        aparelho=extra.pop("aparelho", None) or _aparelho(entrega=f"t-{uuid.uuid7()}"),
        situacao=extra.pop("situacao", SituacaoDoPush.PENDENTE),
        criado_em=AGORA,
        **extra,
    )


def test_o_mesmo_token_nao_fica_ativo_em_dois_registros() -> None:
    _aparelho(entrega="repetido")

    with pytest.raises(IntegrityError), transaction.atomic():
        _aparelho(entrega="repetido")


def test_o_token_de_um_aparelho_inativo_nao_conta() -> None:
    antigo = _aparelho(entrega="repetido")
    assert antigo.desativar(agora=AGORA, motivo=MotivoDaDesativacao.TOKEN_EM_OUTRO_REGISTRO)
    antigo.save()

    novo = _aparelho(entrega="repetido")

    assert AparelhoDePush.objects.ativos().get() == novo


def test_uma_sessao_tem_no_maximo_um_aparelho_ativo() -> None:
    sessao_id = uuid.uuid7()
    _aparelho(entrega="a", sessao_id=sessao_id)

    with pytest.raises(IntegrityError), transaction.atomic():
        _aparelho(entrega="b", sessao_id=sessao_id)


def test_desativar_apaga_o_token_guarda_data_e_motivo_e_nao_repete() -> None:
    aparelho = _aparelho()

    assert aparelho.desativar(agora=AGORA, motivo=MotivoDaDesativacao.SESSAO_ENCERRADA) is True
    aparelho.save()
    aparelho.refresh_from_db()

    assert (aparelho.token_de_push, aparelho.desativado_em, aparelho.motivo_da_desativacao) == (
        "",
        AGORA,
        MotivoDaDesativacao.SESSAO_ENCERRADA,
    )
    assert aparelho.desativar(agora=AGORA, motivo=MotivoDaDesativacao.TOKEN_RECUSADO) is False
    assert aparelho.motivo_da_desativacao == MotivoDaDesativacao.SESSAO_ENCERRADA


def test_desativar_em_lote_so_toca_os_ativos() -> None:
    sessao_id = uuid.uuid7()
    ativo = _aparelho(entrega="a", sessao_id=sessao_id)
    outro = _aparelho(entrega="b")

    alterados = (
        AparelhoDePush.objects.ativos()
        .filter(sessao_id=sessao_id)
        .desativar(agora=AGORA, motivo=MotivoDaDesativacao.SESSAO_ENCERRADA)
    )

    assert alterados == 1
    ativo.refresh_from_db()
    outro.refresh_from_db()
    assert (ativo.token_de_push, ativo.motivo_da_desativacao) == ("", MotivoDaDesativacao.SESSAO_ENCERRADA)
    assert outro.desativado_em is None


@pytest.mark.parametrize(
    "estado",
    [
        {"token_de_push": ""},
        {"desativado_em": AGORA},
        {"motivo_da_desativacao": MotivoDaDesativacao.SESSAO_ENCERRADA},
        {"desativado_em": AGORA, "motivo_da_desativacao": MotivoDaDesativacao.SESSAO_ENCERRADA},
    ],
)
def test_o_banco_recusa_aparelho_em_situacao_incoerente(estado: dict[str, Any]) -> None:
    dados = {"entrega": estado.pop("token_de_push", "entrega-a"), **estado}
    with pytest.raises(IntegrityError), transaction.atomic():
        _aparelho(**dados)


def test_aparelho_e_envio_nunca_sao_apagados() -> None:
    envio = _envio()

    with pytest.raises(RegistroDePushPermanente):
        envio.delete()
    with pytest.raises(RegistroDePushPermanente):
        envio.aparelho.delete()


def test_um_envio_por_notificacao_e_aparelho() -> None:
    envio = _envio()

    with pytest.raises(IntegrityError), transaction.atomic():
        _envio(notificacao=envio.notificacao, aparelho=envio.aparelho)


def test_o_banco_recusa_envio_com_motivo_incoerente() -> None:
    with pytest.raises(IntegrityError), transaction.atomic():
        _envio(motivo=MotivoDoPush.PUSH_DESLIGADO)
    with pytest.raises(IntegrityError), transaction.atomic():
        _envio(situacao=SituacaoDoPush.DISPENSADO)


def test_o_envio_so_muda_enquanto_esta_pendente() -> None:
    envio = _envio()

    assert envio.marcar_enviado(AGORA) is True
    assert (envio.situacao, envio.enviado_em, envio.motivo) == (SituacaoDoPush.ENVIADO, AGORA, "")
    assert envio.falhar(MotivoDoPush.TOKEN_RECUSADO) is False
    assert envio.dispensar(MotivoDoPush.APARELHO_INATIVO) is False
    assert envio.situacao == SituacaoDoPush.ENVIADO


@pytest.mark.parametrize(
    ("acao", "motivo", "situacao"),
    [
        ("dispensar", MotivoDoPush.DESTINATARIO_INATIVO, SituacaoDoPush.DISPENSADO),
        ("falhar", MotivoDoPush.TENTATIVAS_ESGOTADAS, SituacaoDoPush.FALHOU),
    ],
)
def test_dispensar_e_falhar_guardam_o_motivo(acao: str, motivo: str, situacao: str) -> None:
    envio = _envio()

    assert getattr(envio, acao)(motivo) is True
    envio.save()
    envio.refresh_from_db()

    assert (envio.situacao, envio.motivo) == (situacao, motivo)
    assert envio.marcar_enviado(AGORA) is False
