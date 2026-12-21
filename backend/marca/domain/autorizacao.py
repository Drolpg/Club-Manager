"""Funções puras de autorização de `marca` (RF-169, ADR-026).

Decide as ações gerais disponíveis no módulo de marca. A condição espelha os serviços e as rotas de
escrita e histórico do módulo (`marca.gerenciar`, incluindo admin e acesso total).
"""

ACAO_GERENCIAR_MARCA = "gerenciar_marca"


def acoes_gerais(*, pode_gerenciar_marca: bool) -> tuple[str, ...]:
    """O que o ator pode administrar em `marca` agora (RF-169, ADR-026)."""
    return (ACAO_GERENCIAR_MARCA,) if pode_gerenciar_marca else ()
