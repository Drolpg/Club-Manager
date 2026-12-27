"""Corrigir os dados de uma conta: o nome (RF-181) e o e-mail (RF-182, RF-183, RN-041).

O e-mail é credencial: quem o controla redefine a senha. Por isso o admin só pede a troca, e quem a conclui é
quem tem o link enviado ao endereço novo e a senha da conta. A regra não olha o papel de ninguém: tirar o
papel de admin da pessoa antes não abre atalho.

Nome, e-mail e token não vão para auditoria, log nem fila (RNF-26).
"""

import logging
import uuid
from datetime import datetime, timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone

from acesso import public, tasks
from acesso.domain.identificacao import normalizar_email, normalizar_nome
from acesso.models import MotivoDoEncerramento, Situacao, SituacaoDaTroca, TrocaDeEmail, Usuario
from acesso.services import cadastro, sessao, sessao_do_aplicativo, usuarios
from acesso.services.tokens import PRAZO_DA_TROCA_DE_EMAIL, ler_token_da_troca, link_invalido
from auditoria import public as auditoria
from kernel import events, fila, rate_limit
from kernel.errors import BusinessError

logger = logging.getLogger(__name__)

# Por hora. Cada correção manda e-mail e fica na auditoria: sem limite, uma enxurrada esconderia o aviso que
# importa. Cada pedido de troca é um link novo, e um link é uma chance de tentar a senha.
_JANELA = 60 * 60
_NOMES_POR_CONTA = 5
_NOMES_POR_QUEM_PEDE = 20
_TROCAS_POR_CONTA = 3
_TROCAS_POR_QUEM_PEDE = 10
_TROCAS_POR_DESTINO = 3
_EMAIL_MAXIMO = 254

# Quanto tempo o endereço antigo fica guardado à espera do aviso, e quando a rotina passa a repor o envio. A
# espera evita avisar em dobro enquanto a mensagem da própria troca ainda está na fila.
_GUARDA_DO_EMAIL_ANTERIOR = timedelta(hours=24)
_ESPERA_PARA_REPOR = timedelta(minutes=10)

_CAMPOS_DO_ENCERRAMENTO = ("situacao", "encerrada_em", "email_novo", "email_anterior")


def _invalido(campo: str, mensagem: str) -> BusinessError:
    return BusinessError(
        "VALIDATION_ERROR", "Os dados enviados são inválidos.", status=400, details={campo: [mensagem]}
    )


def _email_em_uso() -> BusinessError:
    return BusinessError("EMAIL_EM_USO", "Este e-mail já está em uso.", status=409)


def _limitar(*contagens: tuple[str, str, int]) -> None:
    if not rate_limit.allow(contagens, window=_JANELA):
        raise BusinessError(
            "MUITAS_TENTATIVAS", "Muitos pedidos na última hora. Espere para pedir de novo.", status=429
        )


def _recusar_anonimizada(alvo: Usuario) -> None:
    if alvo.anonimizado_em is not None:
        raise BusinessError(
            "CONTA_ANONIMIZADA", "Esta conta foi anonimizada e não pode mais ser alterada.", status=409
        )


@transaction.atomic
def corrigir_nome(*, ator: Usuario, usuario_id: uuid.UUID, nome: str) -> Usuario:
    """Troca o nome de conta ativa ou desativada, até a do próprio admin. O mesmo nome não muda nada."""
    alvo = usuarios.travar_alvo(ator, usuario_id)
    _recusar_anonimizada(alvo)
    if alvo.situacao == Situacao.AGUARDANDO_VERIFICACAO:
        raise BusinessError("USUARIO_NAO_ESTA_ATIVO", "Quem ainda não verificou o e-mail não é corrigido.")
    novo = normalizar_nome(nome)
    if motivo := usuarios.motivo_do_nome(novo):
        raise _invalido("nome", motivo)
    anterior = alvo.nome
    if novo == anterior:
        return alvo
    _limitar(
        ("correcao-de-nome", str(alvo.id), _NOMES_POR_CONTA),
        ("correcao-de-nome-por-quem-pede", str(ator.id), _NOMES_POR_QUEM_PEDE),
    )
    alvo.corrigir_nome(novo)
    alvo.save(update_fields=["nome"])
    auditoria.registrar(ator_id=ator.id, acao="NOME_CORRIGIDO", item_tipo="usuario", item_id=alvo.id)
    events.publish(public.NomeDoUsuarioTrocado(usuario_id=alvo.id, nome_anterior=anterior))
    if alvo.is_active:
        fila.agendar(tasks.enviar_email_de_nome_corrigido, str(alvo.id))
    return alvo


# Pedir a troca do e-mail.


@transaction.atomic
def pedir_troca_de_email(*, ator: Usuario, usuario_id: uuid.UUID, email: str) -> None:
    """O admin pede; nada muda na conta. O endereço novo recebe o link, e o atual, um aviso."""
    alvo = usuarios.travar_alvo(ator, usuario_id)
    novo = _endereco_aceito(alvo, email)
    _limitar(
        ("troca-de-email", str(alvo.id), _TROCAS_POR_CONTA),
        ("troca-de-email-por-quem-pede", str(ator.id), _TROCAS_POR_QUEM_PEDE),
        ("troca-de-email-por-destino", novo, _TROCAS_POR_DESTINO),
    )
    _abrir_troca(alvo, novo, pedida_por=ator, acao="TROCA_DE_EMAIL_PEDIDA")


def conta_para_trocar_pelo_servidor(nome_de_usuario: str) -> Usuario:
    """A conta que o comando do servidor mostra, para o operador conferir de quem é antes de pedir a troca."""
    alvo = Usuario.objects.filter(nome_de_usuario__iexact=nome_de_usuario).first()
    if alvo is None:
        raise BusinessError("NOT_FOUND", "Não existe conta com este nome de usuário.", status=404)
    _exigir_que_possa_trocar(alvo)
    return alvo


@transaction.atomic
def pedir_troca_pelo_servidor(*, nome_de_usuario: str, email: str) -> None:
    """Só para o comando do servidor: o link dispensa a senha, para quem a perdeu junto com o e-mail."""
    conta = conta_para_trocar_pelo_servidor(nome_de_usuario)
    alvo = Usuario.objects.select_for_update().get(pk=conta.pk)
    _abrir_troca(alvo, _endereco_aceito(alvo, email), pedida_por=None, acao="TROCA_DE_EMAIL_PELO_SERVIDOR")


def _exigir_que_possa_trocar(alvo: Usuario) -> None:
    _recusar_anonimizada(alvo)
    if not alvo.is_active:
        raise BusinessError("USUARIO_NAO_ESTA_ATIVO", "Só conta ativa pode trocar de e-mail.")


def _endereco_aceito(alvo: Usuario, email: str) -> str:
    _exigir_que_possa_trocar(alvo)
    novo = normalizar_email(email)
    if len(novo) > _EMAIL_MAXIMO:
        raise _invalido("email", "Informe um e-mail válido.")
    if motivo := usuarios.motivo_do_email(novo):
        raise _invalido("email", motivo)
    # O cadastro vencido que a rotina ainda não descartou não pode prender o endereço.
    cadastro.descartar_cadastros_vencidos()
    if Usuario.objects.filter(email__iexact=novo).exists():
        raise _email_em_uso()
    return novo


def _abrir_troca(alvo: Usuario, novo: str, *, pedida_por: Usuario | None, acao: str) -> None:
    agora = timezone.now()
    usuarios.cancelar_troca_pendente(alvo.id, agora)
    troca = TrocaDeEmail.objects.create(
        usuario=alvo,
        pedida_por=pedida_por,
        pedida_em=agora,
        expira_em=agora + PRAZO_DA_TROCA_DE_EMAIL,
        email_novo=novo,
    )
    auditoria.registrar(
        ator_id=pedida_por.id if pedida_por else None,
        acao=acao,
        item_tipo="usuario",
        item_id=alvo.id,
        dados={"troca_id": str(troca.id)},
    )
    fila.agendar(tasks.enviar_aviso_de_troca_pedida, str(troca.id))
    fila.agendar(tasks.enviar_link_da_troca_de_email, str(troca.id))


# Consultar e confirmar, com o link.


def consultar_troca_de_email(*, token: str) -> TrocaDeEmail:
    """A troca em aberto do link, com o dono. Qualquer problema dá a mesma recusa, sem dizer qual."""
    troca = TrocaDeEmail.objects.select_related("usuario").filter(pk=ler_token_da_troca(token)).first()
    if troca is None or not troca.vale_em(timezone.now()) or not troca.usuario.is_active:
        raise link_invalido()
    return troca


def confirmar_troca_de_email(*, token: str, senha: str, origem: str) -> uuid.UUID:
    """Conclui a troca e devolve de quem é a conta. Toda sessão dela termina, no site e no aplicativo."""
    lida = consultar_troca_de_email(token=token)
    # Fora da transação: conferir a senha é lento de propósito, e não deve segurar a trava.
    conferida = _conferir_senha(lida.usuario, senha, origem) if lida.exige_senha else None
    if not _concluir(lida, conferida):
        # Fora da transação, para o cancelamento do pedido ficar gravado.
        raise _email_em_uso()
    return lida.usuario_id


def _conferir_senha(conta: Usuario, senha: str, origem: str) -> Usuario:
    """A mesma conferência do login, com os mesmos limites de tentativas (ADR-032)."""
    if not senha:
        raise _invalido("senha", "Informe a senha da conta.")
    try:
        conferida = sessao.autenticar(identificador=conta.email, senha=senha, origem=origem)
    except BusinessError as erro:
        if erro.code != "CREDENCIAIS_INVALIDAS":
            raise
        # Não 401, que o site trata como sessão perdida.
        raise _senha_recusada() from None
    if conferida.id != conta.id:
        # O endereço mudou de dono entre a leitura e a conferência: a senha é de outra conta.
        raise link_invalido()
    return conferida


def _senha_recusada() -> BusinessError:
    return _invalido(
        "senha", "Senha incorreta. Se você não lembra dela, use “Esqueci a senha” e abra este link de novo."
    )


@transaction.atomic
def _concluir(lida: TrocaDeEmail, conferida: Usuario | None) -> bool:
    """Grava a troca com a conta travada, ou devolve `False` se outra conta ficou com o endereço."""
    # A conta antes da troca: é a ordem de quem pede e de quem desativa.
    usuario = Usuario.objects.select_for_update().get(pk=lida.usuario_id)
    troca = TrocaDeEmail.objects.select_for_update().get(pk=lida.pk)
    agora = timezone.now()
    if not usuario.is_active or not troca.vale_em(agora):
        raise link_invalido()
    if troca.exige_senha and (conferida is None or conferida.password != usuario.password):
        raise _senha_recusada()

    cadastro.descartar_cadastros_vencidos()
    anterior = usuario.email
    usuario.trocar_email(troca.email_novo, agora)
    if not _gravar_email(usuario):
        troca.encerrar(SituacaoDaTroca.CANCELADA, agora)
        troca.save(update_fields=_CAMPOS_DO_ENCERRAMENTO)
        return False
    troca.encerrar(SituacaoDaTroca.CONFIRMADA, agora, email_anterior=anterior)
    troca.save(update_fields=_CAMPOS_DO_ENCERRAMENTO)
    auditoria.registrar(
        ator_id=usuario.id,
        acao="EMAIL_ALTERADO",
        item_tipo="usuario",
        item_id=usuario.id,
        dados={"troca_id": str(troca.id)},
    )
    sessao.encerrar_todas_do_site(usuario.id)
    sessao_do_aplicativo.encerrar_todas(
        usuario_id=usuario.id, motivo=MotivoDoEncerramento.EMAIL_ALTERADO, ator_id=usuario.id
    )
    # Com a fila fora do ar, a rotina de hora em hora repõe este aviso.
    fila.agendar(tasks.enviar_aviso_de_troca_concluida, str(troca.id), reposta=True)
    return True


def _gravar_email(usuario: Usuario) -> bool:
    """O índice único decide a disputa pelo endereço, também com um cadastro ainda não confirmado."""
    try:
        with transaction.atomic():
            usuario.save(update_fields=["email", "email_verificado_em", "google_sub"])
    except IntegrityError as erro:
        if "usuario_email_unico" not in str(erro):
            raise
        return False
    return True


# De hora em hora.


def arrumar_trocas_de_email(*, agora: datetime | None = None) -> None:
    """Vence os pedidos, repõe o aviso ao endereço antigo e apaga os endereços que não são mais precisos.

    Idempotente: cada passo só acha o que ainda falta fazer.
    """
    agora = agora or timezone.now()
    TrocaDeEmail.objects.filter(situacao=SituacaoDaTroca.PENDENTE, expira_em__lte=agora).update(
        situacao=SituacaoDaTroca.VENCIDA, encerrada_em=agora, email_novo=""
    )
    sem_aviso = TrocaDeEmail.objects.exclude(email_anterior="")
    desistidas = sem_aviso.filter(encerrada_em__lte=agora - _GUARDA_DO_EMAIL_ANTERIOR).update(
        email_anterior=""
    )
    if desistidas:
        logger.warning("%d troca(s) de e-mail ficaram sem o aviso ao endereço antigo", desistidas)
    for troca_id in list(
        sem_aviso.filter(encerrada_em__lte=agora - _ESPERA_PARA_REPOR).values_list("id", flat=True)
    ):
        fila.agendar_agora(tasks.enviar_aviso_de_troca_concluida, str(troca_id))
