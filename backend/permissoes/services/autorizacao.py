import uuid

from acesso import public as acesso
from kernel.errors import BusinessError
from permissoes.domain import autorizacao as dominio


def exigir_admin(ator_id: uuid.UUID) -> None:
    """Só o admin altera cargos, setores, classificação e concessões (PER-R09).

    O acesso total não dá isto. As rotas já exigem admin; os serviços conferem de novo.
    """
    ator = acesso.usuario_por_id(ator_id)
    if ator is None or not (ator.ativo and ator.admin):
        raise BusinessError("PERMISSION_DENIED", "Só o admin pode fazer isso.", status=403)


def contexto_do_ator(ator_id: uuid.UUID) -> dict[str, bool]:
    """Os fatos do ator para decidir ações nos serializers, lidos uma vez por requisição."""
    ator = acesso.usuario_por_id(ator_id)
    if ator is None:
        return {"ator_ativo": False, "ator_admin": False}
    return {"ator_ativo": ator.ativo, "ator_admin": ator.admin}


def acoes_gerais(ator_id: uuid.UUID) -> tuple[str, ...]:
    """O que o usuário pode administrar em `permissoes` agora (RF-169, ADR-026)."""
    ator = acesso.usuario_por_id(ator_id)
    if ator is None:
        return ()
    return dominio.acoes_gerais(ativo=ator.ativo, admin=ator.admin)
