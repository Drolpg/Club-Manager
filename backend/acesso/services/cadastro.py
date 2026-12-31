"""Cadastro pelo convite, com senha, e verificação do e-mail (RF-004, RF-005, RF-206, RF-207)."""

import uuid

from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from acesso import public, tasks
from acesso.domain.cadastro import PRAZO_DE_VERIFICACAO, cadastro_vencido
from acesso.domain.convite import SituacaoDoConvite
from acesso.domain.identificacao import normalizar_email
from acesso.models import Convite, Situacao, Usuario
from acesso.services import convites, tokens, usuarios
from auditoria import public as auditoria
from kernel import events, fila, rate_limit
from kernel.errors import BusinessError

# Reenvio do link de verificação: 3 por hora por conta (technical-spec, "Limites").
_LIMITE_DE_REENVIO = 3
_JANELA_DE_REENVIO = 60 * 60
_REENVIOS_POR_QUEM_PEDE = 20


def reservar_convite(token: str) -> Convite:
    """Bloqueia a linha do convite e confere que ele está ativo (ACE-R01). Chame dentro de uma transação."""
    convite = Convite.objects.select_for_update().filter(token_hash=convites.hash_do_token(token)).first()
    if convite is None or convite.situacao(timezone.now()) != SituacaoDoConvite.ATIVO:
        raise convites.convite_invalido()
    return convite


def usar_convite(convite: Convite, usuario: Usuario) -> None:
    convite.marcar_usado(usuario=usuario, agora=timezone.now())
    convite.save(update_fields=["usado_em", "usado_por"])
    auditoria.registrar(ator_id=usuario.id, acao="CONVITE_USADO", item_tipo="convite", item_id=convite.id)


@transaction.atomic
def cadastrar(
    *, token: str, nome: str, nome_de_usuario: str, telefone: str, email: str, senha: str
) -> Usuario:
    """Cria o cadastro aguardando verificação e gasta o convite.

    Se os dados forem recusados, a transação é desfeita e o convite continua ativo.
    """
    convite = reservar_convite(token)
    # Um cadastro vencido que a tarefa agendada ainda não descartou não pode prender nome de usuário
    # nem e-mail.
    descartar_cadastros_vencidos()
    usuario = usuarios.criar_usuario(
        nome=nome,
        nome_de_usuario=nome_de_usuario,
        email=email,
        telefone=telefone,
        senha=senha,
        situacao=Situacao.AGUARDANDO_VERIFICACAO,
    )
    usar_convite(convite, usuario)
    # Com a fila fora do ar, nada repõe este e-mail: a pessoa pede o reenvio do link.
    fila.agendar(tasks.enviar_email_de_verificacao, str(usuario.id))
    return usuario


def concluir_cadastro(usuario: Usuario) -> None:
    """Registra a conclusão e publica `CadastroConcluido`. O usuário já está ativo e salvo.

    Quem avisa os admins é `notificacoes`, que trata o evento na mesma transação (ADR-003).
    """
    auditoria.registrar(
        ator_id=usuario.id, acao="CADASTRO_CONCLUIDO", item_tipo="usuario", item_id=usuario.id
    )
    events.publish(public.CadastroConcluido(usuario_id=usuario.id))


@transaction.atomic
def verificar(*, token: str) -> Usuario:
    usuario_id, email = tokens.ler_token_de_verificacao(token)
    usuario = Usuario.objects.select_for_update().filter(pk=usuario_id).first()
    agora = timezone.now()
    if (
        usuario is None
        or usuario.situacao != Situacao.AGUARDANDO_VERIFICACAO
        or usuario.email != email
        or cadastro_vencido(agora=agora, criado_em=usuario.criado_em)
    ):
        raise tokens.link_invalido()
    usuario.verificar_email(agora)
    usuario.save(update_fields=["situacao", "email_verificado_em"])
    concluir_cadastro(usuario)
    return usuario


def _reenvios_da_conta(chave: str) -> tuple[str, str, int]:
    """A mesma contagem para a própria pessoa e para o admin (RN-057)."""
    return "reenvio-de-verificacao", chave, _LIMITE_DE_REENVIO


def reenviar_verificacao(*, identificador: str) -> None:
    """Reenvia o link a quem aguarda verificação. Nunca diz se a conta existe (RN-025).

    Sem conta, segue o mesmo caminho com um ID que não é de ninguém, que a tarefa ignora: com a fila fora do
    ar ou lenta, o tempo da resposta também diria quem existe.
    """
    identificador = normalizar_email(identificador)
    usuario = Usuario.objects.filter(
        Q(nome_de_usuario__iexact=identificador) | Q(email__iexact=identificador),
        situacao=Situacao.AGUARDANDO_VERIFICACAO,
    ).first()
    if usuario is not None and cadastro_vencido(agora=timezone.now(), criado_em=usuario.criado_em):
        usuario = None
    chave = str(usuario.id) if usuario is not None else identificador
    if not rate_limit.allow([_reenvios_da_conta(chave)], window=_JANELA_DE_REENVIO):
        return
    destino = usuario.id if usuario is not None else uuid.uuid4()
    fila.agendar_agora(tasks.enviar_email_de_verificacao, str(destino))


def _travar_pendente(ator: Usuario, usuario_id: uuid.UUID) -> Usuario:
    alvo = usuarios.travar_alvo(ator, usuario_id)
    usuarios.exigir_situacao(
        alvo,
        Situacao.AGUARDANDO_VERIFICACAO,
        "USUARIO_NAO_AGUARDA_VERIFICACAO",
        "Este usuário já verificou o e-mail.",
    )
    return alvo


@transaction.atomic
def reenviar_pelo_admin(*, ator: Usuario, usuario_id: uuid.UUID) -> None:
    """O admin pede outro link para quem aguarda verificação (RF-206). O prazo continua o do cadastro."""
    alvo = _travar_pendente(ator, usuario_id)
    if cadastro_vencido(agora=timezone.now(), criado_em=alvo.criado_em):
        raise BusinessError(
            "PRAZO_DE_VERIFICACAO_VENCIDO",
            "O prazo de 24 horas deste cadastro acabou. Exclua-o e gere outro convite.",
        )
    usuarios.limitar_por_hora(
        _reenvios_da_conta(str(alvo.id)),
        ("reenvio-de-verificacao-por-quem-pede", str(ator.id), _REENVIOS_POR_QUEM_PEDE),
    )
    auditoria.registrar(ator_id=ator.id, acao="VERIFICACAO_REENVIADA", item_tipo="usuario", item_id=alvo.id)
    fila.agendar(tasks.enviar_email_de_verificacao, str(alvo.id))


@transaction.atomic
def excluir_pendente(*, ator: Usuario, usuario_id: uuid.UUID) -> None:
    """O admin tira um cadastro que não verificou o e-mail, sem esperar as 24 horas (RF-207, RN-056).

    O registro vai também para o convite: o histórico do usuário deixa de abrir quando a linha sai.
    """
    alvo = _travar_pendente(ator, usuario_id)
    itens = [("usuario", alvo.id)]
    itens += [("convite", convite_id) for convite_id in alvo.convites_usados.values_list("id", flat=True)]
    for item_tipo, item_id in itens:
        auditoria.registrar(ator_id=ator.id, acao="CADASTRO_DESCARTADO", item_tipo=item_tipo, item_id=item_id)
    # Pela consulta, como no descarte: o modelo recusa apagar uma conta (RN-004).
    Usuario.objects.filter(pk=alvo.pk, situacao=Situacao.AGUARDANDO_VERIFICACAO).delete()


@transaction.atomic
def descartar_cadastros_vencidos() -> int:
    """Remove cadastros que não foram verificados no prazo, liberando nome de usuário e e-mail (ACE-R06).

    Um cadastro não verificado ainda não é um usuário do clube; por isso pode ser removido. O convite que ele
    usou continua usado.
    """
    limite = timezone.now() - PRAZO_DE_VERIFICACAO
    vencidos = list(
        Usuario.objects.select_for_update()
        .filter(situacao=Situacao.AGUARDANDO_VERIFICACAO, criado_em__lte=limite)
        .values_list("id", flat=True)
    )
    for usuario_id in vencidos:
        auditoria.registrar(ator_id=None, acao="CADASTRO_DESCARTADO", item_tipo="usuario", item_id=usuario_id)
    Usuario.objects.filter(pk__in=vencidos).delete()
    return len(vencidos)
