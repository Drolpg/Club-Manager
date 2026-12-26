"""Funções puras de autorização de `permissoes` (RF-169, ADR-026).

Decide as ações gerais do módulo, as ações disponíveis em cada cargo/setor, em cada concessão e no detalhe do
usuário para o admin. As condições espelham os serviços de `permissoes`.
"""

ACAO_GERENCIAR_CARGOS = "gerenciar_cargos"
ACAO_GERENCIAR_SETORES = "gerenciar_setores"
ACAO_GERENCIAR_PERMISSOES = "gerenciar_permissoes"

ACAO_RENOMEAR = "renomear"
ACAO_DESATIVAR = "desativar"
ACAO_REATIVAR = "reativar"

ACAO_REVOGAR = "revogar"

ACAO_CLASSIFICAR = "classificar"
ACAO_CONCEDER_ACESSO_TOTAL = "conceder_acesso_total"
ACAO_REVOGAR_ACESSO_TOTAL = "revogar_acesso_total"


def acoes_gerais(*, ativo: bool, admin: bool) -> tuple[str, ...]:
    """O que o ator pode administrar em `permissoes` agora (RF-169, ADR-026)."""
    if not (ativo and admin):
        return ()
    return (ACAO_GERENCIAR_CARGOS, ACAO_GERENCIAR_SETORES, ACAO_GERENCIAR_PERMISSOES)


def acoes_do_item(*, ativo: bool, ator_ativo: bool, ator_admin: bool) -> tuple[str, ...]:
    """Ações disponíveis sobre um cargo ou setor, conforme o estado e o ator (RF-169, ADR-026)."""
    if not (ator_ativo and ator_admin):
        return ()
    return (ACAO_RENOMEAR, ACAO_DESATIVAR) if ativo else (ACAO_RENOMEAR, ACAO_REATIVAR)


def acoes_da_concessao(*, ativa: bool, ator_ativo: bool, ator_admin: bool) -> tuple[str, ...]:
    """Ações disponíveis sobre uma concessão, conforme o estado e o ator (RF-169, ADR-026)."""
    if not (ator_ativo and ator_admin and ativa):
        return ()
    return (ACAO_REVOGAR,)


def acoes_do_detalhe(
    *, alvo_ativo: bool, tem_acesso_total: bool, ator_ativo: bool, ator_admin: bool
) -> tuple[str, ...]:
    """Ações disponíveis no detalhe do usuário do admin (RF-169, ADR-026)."""
    if not (ator_ativo and ator_admin):
        return ()
    acoes: list[str] = []
    if alvo_ativo:
        acoes.append(ACAO_CLASSIFICAR)
    acoes.append(ACAO_REVOGAR_ACESSO_TOTAL if tem_acesso_total else ACAO_CONCEDER_ACESSO_TOTAL)
    return tuple(acoes)
