"""Sessão do aplicativo: abrir, autenticar, sair, listar e encerrar (ADR-023).

Toda função que muda estado abre a transação, registra a auditoria e publica `SessaoDoAplicativoEncerrada` na
mesma transação (ADR-003). `agora` é opcional, para os testes fixarem o relógio.
"""

import uuid
from datetime import datetime

from django.db import IntegrityError, transaction
from django.db.models import QuerySet
from django.utils import timezone

from acesso import public
from acesso.domain import sessao_do_aplicativo as regras
from acesso.domain import token_de_acesso
from acesso.models import ModoDeEntrada, MotivoDoEncerramento, SessaoDoAplicativo, Usuario
from acesso.services import google
from acesso.services import sessao as sessao_do_site
from acesso.services.autorizacao import exigir_admin, travar_admin_e_usuarios
from auditoria import public as auditoria
from kernel import events
from kernel.errors import BusinessError


def _agora(agora: datetime | None) -> datetime:
    return agora or timezone.now()


def _nao_encontrada() -> BusinessError:
    return BusinessError("NOT_FOUND", "Sessão do aplicativo não encontrada.", status=404)


def _encerrar(
    sessao: SessaoDoAplicativo, *, motivo: MotivoDoEncerramento, ator_id: uuid.UUID | None, agora: datetime
) -> bool:
    """O único caminho que encerra. Repetir não grava de novo, nem audita, nem publica."""
    if not sessao.encerrar(agora=agora, motivo=motivo):
        return False
    sessao.save(update_fields=["encerrada_em", "motivo_do_encerramento"])
    auditoria.registrar(
        ator_id=ator_id,
        acao="SESSAO_DO_APLICATIVO_ENCERRADA",
        item_tipo="usuario",
        item_id=sessao.usuario_id,
        dados={"sessao_id": str(sessao.id), "motivo": str(motivo)},
    )
    events.publish(public.SessaoDoAplicativoEncerrada(sessao_id=sessao.id, usuario_id=sessao.usuario_id))
    return True


def _validas(usuario_id: uuid.UUID, agora: datetime) -> QuerySet[SessaoDoAplicativo]:
    return SessaoDoAplicativo.objects.filter(
        usuario_id=usuario_id, encerrada_em__isnull=True, ultimo_uso_em__gte=agora - regras.PRAZO_SEM_USO
    )


def _liberar_instalacao(instalacao_id: uuid.UUID, *, ator_id: uuid.UUID, agora: datetime) -> None:
    """Uma instalação tem no máximo uma sessão não encerrada: a anterior sai, de qualquer usuário."""
    anterior = (
        SessaoDoAplicativo.objects.select_for_update()
        .filter(instalacao_id=instalacao_id, encerrada_em__isnull=True)
        .first()
    )
    if anterior is None:
        return
    if anterior.vale_em(agora):
        _encerrar(
            anterior, motivo=MotivoDoEncerramento.NOVO_LOGIN_NA_INSTALACAO, ator_id=ator_id, agora=agora
        )
    else:
        _encerrar(
            anterior,
            motivo=MotivoDoEncerramento.PRAZO_SEM_USO,
            ator_id=None,
            agora=regras.vence_em(anterior.ultimo_uso_em),
        )


def _abrir_espaco(usuario: Usuario, agora: datetime) -> None:
    """Encerra as sessões válidas mais antigas do usuário para a nova caber (só as válidas contam, M4)."""
    ativas = list(_validas(usuario.id, agora).values_list("id", "ultimo_uso_em"))
    for sessao in SessaoDoAplicativo.objects.select_for_update().filter(pk__in=regras.excedentes(ativas)):
        _encerrar(sessao, motivo=MotivoDoEncerramento.LIMITE_DE_SESSOES, ator_id=usuario.id, agora=agora)


def _criar(
    usuario: Usuario,
    *,
    instalacao_id: uuid.UUID,
    plataforma: str,
    modelo: str,
    modo: ModoDeEntrada,
    agora: datetime,
) -> tuple[SessaoDoAplicativo, str]:
    token = token_de_acesso.gerar()
    sessao = SessaoDoAplicativo.objects.create(
        usuario=usuario,
        token_hash=token_de_acesso.hash_do_token(token),
        instalacao_id=instalacao_id,
        plataforma=plataforma,
        modelo=modelo,
        modo=modo,
        criada_em=agora,
        ultimo_uso_em=agora,
    )
    auditoria.registrar(
        ator_id=usuario.id,
        acao="SESSAO_DO_APLICATIVO_ABERTA",
        item_tipo="usuario",
        item_id=usuario.id,
        dados={"sessao_id": str(sessao.id), "plataforma": plataforma, "modo": str(modo)},
    )
    return sessao, token


@transaction.atomic
def abrir(
    *,
    usuario: Usuario,
    instalacao_id: uuid.UUID,
    plataforma: str,
    modelo: str,
    modo: ModoDeEntrada,
    agora: datetime | None = None,
) -> tuple[SessaoDoAplicativo, str]:
    """Abre a sessão e devolve o token, que só existe aqui. O banco guarda o hash."""
    agora = _agora(agora)
    # Trava o usuário: dois logins dele ao mesmo tempo não passam juntos do limite.
    atual = Usuario.objects.select_for_update().filter(pk=usuario.pk).first()
    # A senha pode ter sido trocada, ou o usuário desativado, entre a conferência e a trava: esta sessão
    # sobreviveria ao encerramento das outras (RF-153).
    if atual is None or not atual.is_active or atual.password != usuario.password:
        raise sessao_do_site.credenciais_invalidas()
    _liberar_instalacao(instalacao_id, ator_id=usuario.id, agora=agora)
    _abrir_espaco(usuario, agora)
    try:
        with transaction.atomic():
            return _criar(
                usuario,
                instalacao_id=instalacao_id,
                plataforma=plataforma,
                modelo=modelo,
                modo=modo,
                agora=agora,
            )
    except IntegrityError:
        # Outro login na mesma instalação, ao mesmo tempo, fez o índice parcial recusar este: repete uma vez.
        _liberar_instalacao(instalacao_id, ator_id=usuario.id, agora=agora)
        return _criar(
            usuario, instalacao_id=instalacao_id, plataforma=plataforma, modelo=modelo, modo=modo, agora=agora
        )


@transaction.atomic
def entrar_com_senha(
    *,
    identificador: str,
    senha: str,
    origem: str,
    instalacao_id: uuid.UUID,
    plataforma: str,
    modelo: str,
    agora: datetime | None = None,
) -> tuple[SessaoDoAplicativo, str]:
    """O mesmo serviço do login do site decide (regras, respostas e limites); depois abre a sessão."""
    usuario = sessao_do_site.autenticar(identificador=identificador, senha=senha, origem=origem)
    return abrir(
        usuario=usuario,
        instalacao_id=instalacao_id,
        plataforma=plataforma,
        modelo=modelo,
        modo=ModoDeEntrada.SENHA,
        agora=agora,
    )


def entrar_com_google(
    *, credencial: str, instalacao_id: uuid.UUID, plataforma: str, modelo: str, agora: datetime | None = None
) -> tuple[SessaoDoAplicativo, str]:
    identidade = google.identificar(credencial)
    with transaction.atomic():
        return abrir(
            usuario=google.entrar(identidade),
            instalacao_id=instalacao_id,
            plataforma=plataforma,
            modelo=modelo,
            modo=ModoDeEntrada.GOOGLE,
            agora=agora,
        )


def cadastrar_com_google(
    *,
    token: str,
    credencial: str,
    nome: str,
    nome_de_usuario: str,
    telefone: str,
    senha: str,
    instalacao_id: uuid.UUID,
    plataforma: str,
    modelo: str,
    agora: datetime | None = None,
) -> tuple[SessaoDoAplicativo, str]:
    """O cadastro do site com o Google, e a sessão do aplicativo na mesma transação."""
    identidade = google.identificar(credencial)
    with transaction.atomic():
        usuario = google.cadastrar(
            identidade,
            token=token,
            nome=nome,
            nome_de_usuario=nome_de_usuario,
            telefone=telefone,
            senha=senha,
        )
        return abrir(
            usuario=usuario,
            instalacao_id=instalacao_id,
            plataforma=plataforma,
            modelo=modelo,
            modo=ModoDeEntrada.GOOGLE,
            agora=agora,
        )


def autenticar(*, token: str, agora: datetime | None = None) -> tuple[Usuario, SessaoDoAplicativo] | None:
    """O dono da sessão e a sessão, ou `None` para qualquer token que não vale (mesma resposta)."""
    if not token_de_acesso.formato_valido(token):
        return None
    agora = _agora(agora)
    sessao = (
        SessaoDoAplicativo.objects.select_related("usuario")
        .filter(token_hash=token_de_acesso.hash_do_token(token))
        .first()
    )
    if sessao is None or not sessao.vale_em(agora) or not sessao.usuario.is_active:
        return None
    if regras.precisa_gravar_uso(agora=agora, ultimo_uso_em=sessao.ultimo_uso_em):
        # Condicional: requisições paralelas não gravam duas vezes.
        SessaoDoAplicativo.objects.filter(
            pk=sessao.pk,
            encerrada_em__isnull=True,
            ultimo_uso_em__lte=agora - regras.INTERVALO_DO_ULTIMO_USO,
        ).update(ultimo_uso_em=agora)
        sessao.ultimo_uso_em = agora
    return sessao.usuario, sessao


@transaction.atomic
def sair(*, ator: Usuario, sessao_id: uuid.UUID, agora: datetime | None = None) -> None:
    """Encerra a sessão em que o usuário está."""
    sessao = SessaoDoAplicativo.objects.select_for_update().filter(pk=sessao_id, usuario_id=ator.id).first()
    if sessao is None:
        raise _nao_encontrada()
    _encerrar(sessao, motivo=MotivoDoEncerramento.SAIDA, ator_id=ator.id, agora=_agora(agora))


def listar_minhas(*, ator: Usuario, agora: datetime | None = None) -> list[SessaoDoAplicativo]:
    """As sessões do ator que ainda valem, da usada mais recentemente para a menos."""
    return list(_validas(ator.id, _agora(agora)))


@transaction.atomic
def encerrar_minha(*, ator: Usuario, sessao_id: uuid.UUID, agora: datetime | None = None) -> None:
    """Só as do ator; a de outro responde como inexistente. Já encerrada: nada muda."""
    sessao = SessaoDoAplicativo.objects.select_for_update().filter(pk=sessao_id, usuario_id=ator.id).first()
    if sessao is None:
        raise _nao_encontrada()
    _encerrar(
        sessao, motivo=MotivoDoEncerramento.ENCERRADA_PELO_USUARIO, ator_id=ator.id, agora=_agora(agora)
    )


def encerrar_todas_as_minhas(*, ator: Usuario, agora: datetime | None = None) -> int:
    """Sair de todos os aparelhos, inclusive o atual."""
    return encerrar_todas(
        usuario_id=ator.id, motivo=MotivoDoEncerramento.ENCERRADA_PELO_USUARIO, ator_id=ator.id, agora=agora
    )


def _usuario_existe(usuario_id: uuid.UUID) -> None:
    if not Usuario.objects.filter(pk=usuario_id).exists():
        raise BusinessError("NOT_FOUND", "Usuário não encontrado.", status=404)


def _travar_para_encerrar(ator: Usuario, usuario_id: uuid.UUID) -> None:
    exigir_admin(ator)
    if usuario_id not in travar_admin_e_usuarios(ator.id, usuario_id):
        raise BusinessError("NOT_FOUND", "Usuário não encontrado.", status=404)


def listar_do_usuario(
    *, ator: Usuario, usuario_id: uuid.UUID, agora: datetime | None = None
) -> list[SessaoDoAplicativo]:
    exigir_admin(ator)
    _usuario_existe(usuario_id)
    return list(_validas(usuario_id, _agora(agora)))


@transaction.atomic
def encerrar_do_usuario(
    *, ator: Usuario, usuario_id: uuid.UUID, sessao_id: uuid.UUID, agora: datetime | None = None
) -> None:
    _travar_para_encerrar(ator, usuario_id)
    sessao = (
        SessaoDoAplicativo.objects.select_for_update().filter(pk=sessao_id, usuario_id=usuario_id).first()
    )
    if sessao is None:
        raise _nao_encontrada()
    _encerrar(sessao, motivo=MotivoDoEncerramento.ENCERRADA_PELO_ADMIN, ator_id=ator.id, agora=_agora(agora))


@transaction.atomic
def encerrar_todas_do_usuario(*, ator: Usuario, usuario_id: uuid.UUID, agora: datetime | None = None) -> int:
    _travar_para_encerrar(ator, usuario_id)
    return encerrar_todas(
        usuario_id=usuario_id, motivo=MotivoDoEncerramento.ENCERRADA_PELO_ADMIN, ator_id=ator.id, agora=agora
    )


@transaction.atomic
def encerrar_todas(
    *,
    usuario_id: uuid.UUID,
    motivo: MotivoDoEncerramento,
    ator_id: uuid.UUID | None,
    agora: datetime | None = None,
) -> int:
    """Encerra as sessões não encerradas do usuário, com um registro e um evento por sessão."""
    agora = _agora(agora)
    sessoes = SessaoDoAplicativo.objects.select_for_update().filter(
        usuario_id=usuario_id, encerrada_em__isnull=True
    )
    return sum(
        _encerrar(sessao, motivo=motivo, ator_id=ator_id, agora=agora) for sessao in sessoes.order_by("id")
    )


def encerrar_vencidas(*, agora: datetime | None = None) -> int:
    """Tarefa diária: registra como encerradas as sessões que passaram do prazo sem uso.

    Uma transação por sessão: a falha numa não desfaz as outras. Idempotente: a segunda rodada não acha nada.
    """
    agora = _agora(agora)
    candidatas = (
        SessaoDoAplicativo.objects.filter(
            encerrada_em__isnull=True, ultimo_uso_em__lt=agora - regras.PRAZO_SEM_USO
        )
        .order_by("id")
        .values_list("id", flat=True)
    )
    encerradas = 0
    for sessao_id in list(candidatas):
        with transaction.atomic():
            sessao = SessaoDoAplicativo.objects.select_for_update().filter(pk=sessao_id).first()
            if sessao is None or sessao.vale_em(agora):
                continue
            encerradas += _encerrar(
                sessao,
                motivo=MotivoDoEncerramento.PRAZO_SEM_USO,
                ator_id=None,
                agora=regras.vence_em(sessao.ultimo_uso_em),
            )
    return encerradas
