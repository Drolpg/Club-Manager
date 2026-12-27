"""Anonimizar uma conta desativada (RF-180, RN-039), e refazer isso ao restaurar uma cópia (RF-184).

Não tem volta. Só o cadastro muda: os outros módulos guardam o ID e passam a mostrar o marcador. Quem guarda
texto ou arquivo com o nome o retira ao receber o evento. Nada da pessoa vai para auditoria, log ou fila
(RNF-26).
"""

import uuid
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, datetime

from django.db import transaction
from django.utils import timezone

from acesso import public
from acesso.domain.anonimizacao import marcadores
from acesso.models import MotivoDoEncerramento, SessaoDoAplicativo, Situacao, TrocaDeEmail, Usuario
from acesso.services import sessao, sessao_do_aplicativo, usuarios
from acesso.services.autorizacao import exigir_admin, travar_admin_e_usuarios
from auditoria import public as auditoria
from kernel import events
from kernel.errors import BusinessError


def anonimizar(
    *,
    ator: Usuario,
    usuario_id: uuid.UUID,
    pedido_em: date,
    nome_de_usuario: str,
    senha: str,
    origem: str,
) -> Usuario:
    """O admin confirma com a própria senha e o nome de usuário da conta. Ou tudo muda, ou nada."""
    exigir_admin(ator)
    if pedido_em > timezone.localdate():
        raise usuarios.campo_invalido("pedido_em", "A data do pedido não pode ser depois de hoje.")
    # Fora da transação: conferir a senha é lento de propósito, e a tentativa conta mesmo se o resto falhar.
    conferido = _conferir_senha(ator, senha, origem)
    with transaction.atomic():
        alvo = _travar_e_conferir(conferido, usuario_id, nome_de_usuario)
        events.publish(public.AnonimizacaoPedida(usuario_id=alvo.id))
        _aplicar(alvo, anonimizado_em=timezone.now(), ator_id=ator.id)
        # Sem campo de texto: ninguém escreve o nome da pessoa no registro.
        auditoria.registrar(
            ator_id=ator.id,
            acao="CONTA_ANONIMIZADA",
            item_tipo="usuario",
            item_id=alvo.id,
            dados={"pedido_em": pedido_em.isoformat()},
        )
    return alvo


def _conferir_senha(ator: Usuario, senha: str, origem: str) -> Usuario:
    """A mesma conferência do login, com os mesmos limites de tentativas (ADR-032)."""
    try:
        conferido = sessao.autenticar(identificador=ator.email, senha=senha, origem=origem)
    except BusinessError as erro:
        if erro.code != "CREDENCIAIS_INVALIDAS":
            raise
        # Não 401, que o site trata como sessão perdida.
        raise _senha_recusada() from None
    if conferido.id != ator.id:
        # O endereço mudou de dono desde que a requisição foi autenticada: a senha é de outra conta.
        raise _senha_recusada()
    return conferido


def _senha_recusada() -> BusinessError:
    return usuarios.campo_invalido("senha", "Senha incorreta.")


def _travar_e_conferir(conferido: Usuario, usuario_id: uuid.UUID, nome_de_usuario: str) -> Usuario:
    travados = travar_admin_e_usuarios(conferido.id, usuario_id)
    if travados[conferido.id].password != conferido.password:
        raise _senha_recusada()
    alvo = travados.get(usuario_id)
    if alvo is None:
        raise usuarios.nao_encontrado()
    # Com isto e o ator conferido depois da trava, sempre sobra um admin ativo (RN-024).
    usuarios.impedir_em_si_mesmo(conferido, alvo)
    usuarios.recusar_anonimizada(alvo)
    usuarios.exigir_situacao(
        alvo, Situacao.INATIVO, "USUARIO_NAO_ESTA_INATIVO", "Só usuário inativo pode ser anonimizado."
    )
    if nome_de_usuario != alvo.nome_de_usuario:
        raise usuarios.campo_invalido("nome_de_usuario", "Não é o nome de usuário desta conta.")
    return alvo


def _aplicar(conta: Usuario, *, anonimizado_em: datetime, ator_id: uuid.UUID | None) -> None:
    """Tira os dados da conta travada e inativa, e avisa os outros módulos na mesma transação."""
    agora = timezone.now()
    nome_anterior = conta.nome
    usuarios.cancelar_troca_pendente(conta.id, agora)
    # A troca concluída há pouco ainda guarda o endereço antigo, à espera do aviso.
    TrocaDeEmail.objects.filter(usuario=conta).exclude(email_anterior="").update(email_anterior="")
    sessao.encerrar_todas_do_site(conta.id)
    sessao_do_aplicativo.encerrar_todas(
        usuario_id=conta.id, motivo=MotivoDoEncerramento.USUARIO_DESATIVADO, ator_id=ator_id, agora=agora
    )
    for do_aplicativo in SessaoDoAplicativo.objects.select_for_update().filter(usuario=conta).order_by("id"):
        do_aplicativo.anonimizar()
        do_aplicativo.save(update_fields=["modelo", "instalacao_id"])
    conta.anonimizar(marcadores(conta.id), anonimizado_em)
    conta.save()
    events.publish(public.NomeDoUsuarioTrocado(usuario_id=conta.id, nome_anterior=nome_anterior))
    events.publish(public.UsuarioAnonimizado(usuario_id=conta.id))


# Ao restaurar uma cópia de segurança.


@dataclass(frozen=True)
class Reaplicacao:
    """Só contagens: é o que o comando mostra na tela."""

    reaplicadas: int
    ja_anonimizadas: int
    inexistentes: int
    admins_ativos: int


@transaction.atomic
def reaplicar(anonimizadas: Mapping[uuid.UUID, datetime]) -> Reaplicacao:
    """Refaz, no banco de uma cópia, as anonimizações feitas depois dela, com a data de cada uma.

    Sem `AnonimizacaoPedida`: a decisão já foi tomada, e a pendência que a cópia traz não a desfaz. Repetir
    não muda nada.
    """
    contas = list(Usuario.objects.select_for_update().filter(pk__in=anonimizadas).order_by("id"))
    reaplicadas = 0
    for conta in contas:
        if conta.anonimizado_em is not None:
            continue
        if conta.situacao != Situacao.INATIVO:
            usuarios.aplicar_desativacao(conta, ator_id=None)
        _aplicar(conta, anonimizado_em=anonimizadas[conta.id], ator_id=None)
        auditoria.registrar(
            ator_id=None, acao="ANONIMIZACAO_REAPLICADA", item_tipo="usuario", item_id=conta.id
        )
        reaplicadas += 1
    return Reaplicacao(
        reaplicadas=reaplicadas,
        ja_anonimizadas=len(contas) - reaplicadas,
        inexistentes=len(anonimizadas) - len(contas),
        admins_ativos=Usuario.objects.filter(admin=True, situacao=Situacao.ATIVO).count(),
    )
