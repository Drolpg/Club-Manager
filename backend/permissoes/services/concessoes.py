"""Concessões de permissão a cargo, setor ou usuário (RF-019, RF-020, RF-022, RF-023; PER-R06)."""

import uuid
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime

from django.db import IntegrityError, transaction
from django.utils import timezone

from acesso import public as acesso
from auditoria import public as auditoria
from kernel import events
from kernel.errors import BusinessError
from permissoes import catalogo, public
from permissoes.domain import autorizacao as dominio_autorizacao
from permissoes.domain.resolucao import ACESSO_TOTAL
from permissoes.models import AlvoDaConcessao, Cargo, Concessao, Setor
from permissoes.services.autorizacao import exigir_admin

# O tipo do alvo é também o tipo do item no histórico da auditoria.
_ITEM_DA_AUDITORIA = {
    AlvoDaConcessao.CARGO: "cargo",
    AlvoDaConcessao.SETOR: "setor",
    AlvoDaConcessao.USUARIO: "usuario",
}


@dataclass(frozen=True)
class ConcessaoInfo:
    """Uma concessão com o nome do alvo, pronta para a API mostrar."""

    id: uuid.UUID
    permissao: str
    alvo_tipo: str
    alvo_id: uuid.UUID
    alvo_nome: str
    concedida_em: datetime
    revogada_em: datetime | None
    acoes: tuple[str, ...] = ()


def _invalido(campo: str, mensagem: str) -> BusinessError:
    return BusinessError(
        "VALIDATION_ERROR", "Os dados enviados são inválidos.", status=400, details={campo: [mensagem]}
    )


def _alvo_id(concessao: Concessao) -> uuid.UUID:
    alvo_id = {
        AlvoDaConcessao.CARGO: concessao.cargo_id,
        AlvoDaConcessao.SETOR: concessao.setor_id,
        AlvoDaConcessao.USUARIO: concessao.usuario_id,
    }[AlvoDaConcessao(concessao.alvo_tipo)]
    if alvo_id is None:
        raise RuntimeError(f"Concessão {concessao.id} sem alvo do tipo {concessao.alvo_tipo}.")
    return alvo_id


def _auditar(ator_id: uuid.UUID, acao: str, concessao: Concessao) -> None:
    auditoria.registrar(
        ator_id=ator_id,
        acao=acao,
        item_tipo=_ITEM_DA_AUDITORIA[AlvoDaConcessao(concessao.alvo_tipo)],
        item_id=_alvo_id(concessao),
        dados={"permissao": concessao.permissao, "concessao_id": str(concessao.id)},
    )


def _publicar_se_individual(concessao: Concessao, *, concedida: bool) -> None:
    """Só a concessão a uma pessoa vira evento; a de cargo ou setor não tem um destinatário único."""
    if concessao.alvo_tipo == AlvoDaConcessao.USUARIO:
        events.publish(
            public.ConcessaoIndividualAlterada(
                usuario_id=_alvo_id(concessao), permissao=concessao.permissao, concedida=concedida
            )
        )


def _travar_ator_e_pessoa(ator_id: uuid.UUID, alvo_tipo: str, alvo_id: uuid.UUID) -> None:
    """Confere o ator de novo depois da trava; a pessoa que recebe ou perde a permissão também é travada."""
    pessoas = (alvo_id,) if alvo_tipo == AlvoDaConcessao.USUARIO else ()
    acesso.travar_admin_e_usuarios(ator_id, *pessoas)


def _validar_alvo(alvo_tipo: AlvoDaConcessao, alvo_id: uuid.UUID) -> dict[str, uuid.UUID]:
    """Confere que o alvo existe, com o cargo ou o setor travado, e devolve o campo que o referencia."""
    if alvo_tipo is AlvoDaConcessao.CARGO:
        existe, campo = Cargo.objects.select_for_update().filter(pk=alvo_id).first() is not None, "cargo_id"
    elif alvo_tipo is AlvoDaConcessao.SETOR:
        existe, campo = Setor.objects.select_for_update().filter(pk=alvo_id).first() is not None, "setor_id"
    else:
        existe, campo = acesso.usuario_por_id(alvo_id) is not None, "usuario_id"
    if not existe:
        raise _invalido("alvo_id", "Alvo não encontrado.")
    return {campo: alvo_id}


def _ativa(permissao: str, alvo_tipo: AlvoDaConcessao, alvo: dict[str, uuid.UUID]) -> Concessao | None:
    return Concessao.objects.filter(
        permissao=permissao, alvo_tipo=alvo_tipo, revogada_em__isnull=True, **alvo
    ).first()


@transaction.atomic
def conceder(
    ator_id: uuid.UUID, permissao: str, alvo_tipo: str, alvo_id: uuid.UUID
) -> tuple[Concessao, bool]:
    """Concede uma permissão do catálogo. Devolve a concessão e se ela foi criada agora.

    Se o alvo já tem a permissão, devolve a concessão existente, sem criar outra nem auditar (RF-022).
    """
    exigir_admin(ator_id)
    if not catalogo.conhecida(permissao):
        raise _invalido("permissao", "Permissão desconhecida.")
    try:
        tipo = AlvoDaConcessao(alvo_tipo)
    except ValueError:
        raise _invalido("alvo_tipo", "Tipo de alvo desconhecido.") from None
    if permissao == ACESSO_TOTAL and tipo is not AlvoDaConcessao.USUARIO:
        raise BusinessError(
            "ACESSO_TOTAL_SO_PARA_USUARIO", "O acesso total só pode ser concedido a uma pessoa."
        )
    _travar_ator_e_pessoa(ator_id, tipo, alvo_id)
    alvo = _validar_alvo(tipo, alvo_id)

    existente = _ativa(permissao, tipo, alvo)
    if existente is not None:
        return existente, False
    try:
        # O savepoint mantém a transação utilizável se duas requisições concederem ao mesmo tempo.
        with transaction.atomic():
            concessao = Concessao.objects.create(
                permissao=permissao,
                alvo_tipo=tipo,
                concedida_por_id=ator_id,
                concedida_em=timezone.now(),
                **alvo,
            )
    except IntegrityError:
        existente = _ativa(permissao, tipo, alvo)
        if existente is None:
            raise
        return existente, False
    _auditar(ator_id, "PERMISSAO_CONCEDIDA", concessao)
    _publicar_se_individual(concessao, concedida=True)
    return concessao, True


@transaction.atomic
def conceder_acesso_total(ator_id: uuid.UUID, usuario_id: uuid.UUID) -> tuple[Concessao, bool]:
    """Concede acesso total ao usuário, sem expor o código interno ao cliente (RF-169, RF-022)."""
    exigir_admin(ator_id)
    if acesso.usuario_por_id(usuario_id) is None:
        raise BusinessError("NOT_FOUND", "Usuário não encontrado.", status=404)
    return conceder(ator_id, ACESSO_TOTAL, AlvoDaConcessao.USUARIO, usuario_id)


@transaction.atomic
def revogar(ator_id: uuid.UUID, concessao_id: uuid.UUID) -> Concessao:
    exigir_admin(ator_id)
    # O alvo de uma concessão nunca muda: dá para lê-lo antes e travar os usuários primeiro, como em conceder.
    lida = Concessao.objects.filter(pk=concessao_id).first()
    if lida is None:
        raise BusinessError("NOT_FOUND", "Concessão não encontrada.", status=404)
    _travar_ator_e_pessoa(ator_id, lida.alvo_tipo, _alvo_id(lida))
    concessao = Concessao.objects.select_for_update().get(pk=concessao_id)
    if not concessao.ativa:
        raise BusinessError("CONCESSAO_JA_REVOGADA", "Esta concessão já foi revogada.")
    concessao.revogar(por=ator_id, agora=timezone.now())
    concessao.save(update_fields=["revogada_por_id", "revogada_em"])
    _auditar(ator_id, "PERMISSAO_REVOGADA", concessao)
    _publicar_se_individual(concessao, concedida=False)
    return concessao


def listar_ativas(ator_id: uuid.UUID) -> list[Concessao]:
    exigir_admin(ator_id)
    return list(Concessao.objects.filter(revogada_em__isnull=True).select_related("cargo", "setor"))


def descrever(concessoes: Iterable[Concessao], *, ator_id: uuid.UUID) -> list[ConcessaoInfo]:
    """Junta o nome do alvo e as ações a cada concessão. O nome do usuário vem de `acesso`."""
    ator = acesso.usuario_por_id(ator_id)
    ator_ativo = ator.ativo if ator is not None else False
    ator_admin = ator.admin if ator is not None else False
    nomes_de_usuarios: dict[uuid.UUID, str] = {}

    def nome_do_alvo(concessao: Concessao) -> str:
        if concessao.cargo is not None:
            return concessao.cargo.nome
        if concessao.setor is not None:
            return concessao.setor.nome
        usuario_id = _alvo_id(concessao)
        if usuario_id not in nomes_de_usuarios:
            usuario = acesso.usuario_por_id(usuario_id)
            nomes_de_usuarios[usuario_id] = usuario.nome if usuario else ""
        return nomes_de_usuarios[usuario_id]

    return [
        ConcessaoInfo(
            id=c.id,
            permissao=c.permissao,
            alvo_tipo=c.alvo_tipo,
            alvo_id=_alvo_id(c),
            alvo_nome=nome_do_alvo(c),
            concedida_em=c.concedida_em,
            revogada_em=c.revogada_em,
            acoes=dominio_autorizacao.acoes_da_concessao(
                ativa=c.ativa, ator_ativo=ator_ativo, ator_admin=ator_admin
            ),
        )
        for c in concessoes
    ]
