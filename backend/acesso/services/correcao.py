"""Corrigir os dados de uma conta: o nome (RF-181).

O nome não vai para auditoria, log nem fila (RNF-26).
"""

import uuid

from django.db import transaction

from acesso import public, tasks
from acesso.models import Situacao, Usuario
from acesso.services import usuarios
from auditoria import public as auditoria
from kernel import events, fila
from kernel.errors import BusinessError


def _invalido(campo: str, mensagem: str) -> BusinessError:
    return BusinessError(
        "VALIDATION_ERROR", "Os dados enviados são inválidos.", status=400, details={campo: [mensagem]}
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
    novo = nome.strip()
    if not novo:
        raise _invalido("nome", "Informe o nome.")
    anterior = alvo.nome
    if novo == anterior:
        return alvo
    alvo.corrigir_nome(novo)
    alvo.save(update_fields=["nome"])
    auditoria.registrar(ator_id=ator.id, acao="NOME_CORRIGIDO", item_tipo="usuario", item_id=alvo.id)
    events.publish(public.NomeDoUsuarioTrocado(usuario_id=alvo.id, nome_anterior=anterior))
    if alvo.is_active:
        fila.agendar(tasks.enviar_email_de_nome_corrigido, str(alvo.id))
    return alvo
