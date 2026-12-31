"""Funções puras de autorização de `acesso` (RF-169, ADR-026).

Decide as ações gerais do módulo, as ações disponíveis em cada usuário para o admin e as ações disponíveis em
cada convite. As condições espelham os serviços (`usuarios.py`, `cadastro.py`, `correcao.py`,
`anonimizacao.py` e `convites.py`).
"""

from acesso.domain.convite import SituacaoDoConvite

ACAO_GERENCIAR_USUARIOS = "gerenciar_usuarios"
ACAO_GERENCIAR_CONVITES = "gerenciar_convites"

ACAO_DESATIVAR = "desativar"
ACAO_REATIVAR = "reativar"
ACAO_TORNAR_ADMIN = "tornar_admin"
ACAO_REMOVER_ADMIN = "remover_admin"
ACAO_CORRIGIR_NOME = "corrigir_nome"
ACAO_TROCAR_EMAIL = "trocar_email"
ACAO_ANONIMIZAR = "anonimizar"
ACAO_REENVIAR_VERIFICACAO = "reenviar_verificacao"
ACAO_EXCLUIR_CADASTRO = "excluir_cadastro"

PAPEL_ADMIN = "ADMIN"
PAPEL_DIRETOR = "DIRETOR"

ACAO_REGENERAR_CONVITE = "regenerar"
ACAO_REVOGAR_CONVITE = "revogar"

_USUARIO_ATIVO = "ATIVO"
_USUARIO_INATIVO = "INATIVO"
_USUARIO_AGUARDANDO = "AGUARDANDO_VERIFICACAO"


def acoes_gerais(*, ativo: bool, admin: bool, pode_gerenciar_convites: bool) -> tuple[str, ...]:
    """O que o ator pode administrar em `acesso` agora (RF-169, ADR-026)."""
    if not ativo:
        return ()
    acoes: list[str] = []
    if admin:
        acoes.append(ACAO_GERENCIAR_USUARIOS)
    if pode_gerenciar_convites:
        acoes.append(ACAO_GERENCIAR_CONVITES)
    return tuple(acoes)


def papel_do_usuario(admin: bool) -> str:
    return PAPEL_ADMIN if admin else PAPEL_DIRETOR


def acoes_do_usuario(
    *,
    situacao: str,
    alvo_admin: bool,
    e_o_proprio: bool,
    ator_ativo: bool,
    ator_admin: bool,
    anonimizado: bool = False,
    cadastro_vencido: bool = False,
) -> tuple[str, ...]:
    """Ações de administração disponíveis sobre um usuário, conforme o estado e o ator (RF-169, RN-024).

    A de anonimizar aparece mesmo com cobrança ou saída em andamento, que `acesso` não conhece: a rota as
    recusa.
    """
    if anonimizado or not (ator_ativo and ator_admin):
        return ()
    acoes: list[str] = []
    if situacao == _USUARIO_ATIVO and not e_o_proprio:
        acoes.append(ACAO_DESATIVAR)
    if situacao == _USUARIO_INATIVO:
        acoes.append(ACAO_REATIVAR)
    if situacao == _USUARIO_ATIVO and not alvo_admin:
        acoes.append(ACAO_TORNAR_ADMIN)
    if alvo_admin and not e_o_proprio:
        acoes.append(ACAO_REMOVER_ADMIN)
    if situacao in (_USUARIO_ATIVO, _USUARIO_INATIVO):
        acoes.append(ACAO_CORRIGIR_NOME)
    if situacao == _USUARIO_ATIVO:
        acoes.append(ACAO_TROCAR_EMAIL)
    if situacao == _USUARIO_INATIVO and not e_o_proprio:
        acoes.append(ACAO_ANONIMIZAR)
    if situacao == _USUARIO_AGUARDANDO:
        if not cadastro_vencido:
            acoes.append(ACAO_REENVIAR_VERIFICACAO)
        acoes.append(ACAO_EXCLUIR_CADASTRO)
    return tuple(acoes)


def acoes_do_convite(situacao: SituacaoDoConvite) -> tuple[str, ...]:
    """Ações disponíveis sobre um convite conforme a situação atual (RF-169)."""
    acoes: list[str] = []
    if situacao in (SituacaoDoConvite.ATIVO, SituacaoDoConvite.EXPIRADO):
        acoes.append(ACAO_REGENERAR_CONVITE)
    if situacao == SituacaoDoConvite.ATIVO:
        acoes.append(ACAO_REVOGAR_CONVITE)
    return tuple(acoes)
