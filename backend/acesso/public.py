"""API pública do módulo `acesso`.

É o único arquivo deste módulo que outros módulos podem importar
(docs/sdd/02-plan.md).
"""

import uuid
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime

from acesso import portas
from acesso.domain import anonimizacao
from acesso.domain import sessao_do_aplicativo as regras_da_sessao
from acesso.models import SessaoDoAplicativo, Situacao, Usuario
from acesso.services import autorizacao
from acesso.services.historico import Ator, RegistroDoHistorico, com_nomes
from kernel.busca import contem


@dataclass(frozen=True)
class UsuarioInfo:
    """O que os outros módulos podem saber de um usuário. Não é o modelo persistido."""

    id: uuid.UUID
    nome: str
    nome_de_usuario: str
    email: str
    admin: bool
    ativo: bool


@dataclass(frozen=True)
class PerfilInfo:
    """O que o perfil mostra de um usuário. O telefone só sai aqui, e não em `UsuarioInfo`."""

    id: uuid.UUID
    nome: str
    nome_de_usuario: str
    email: str
    telefone: str
    admin: bool
    ativo: bool
    cadastrado_em: datetime


@dataclass(frozen=True)
class CadastroConcluido:
    """Evento de integração: um diretor concluiu o cadastro (conta ativa, sem cargo)."""

    usuario_id: uuid.UUID


@dataclass(frozen=True)
class PapelDeAdminAlterado:
    """Evento de integração: o usuário ganhou (`admin=True`) ou perdeu (`admin=False`) o papel de admin."""

    usuario_id: uuid.UUID
    admin: bool


@dataclass(frozen=True)
class UsuarioDesativado:
    """Evento de integração: um usuário ativo foi desativado por um administrador."""

    usuario_id: uuid.UUID
    desativado_em: datetime


@dataclass(frozen=True)
class SessaoDoAplicativoEncerrada:
    """Evento de integração: uma sessão do aplicativo foi encerrada, por qualquer motivo (ADR-023)."""

    sessao_id: uuid.UUID
    usuario_id: uuid.UUID


@dataclass(frozen=True)
class NomeDoUsuarioTrocado:
    """Evento de integração: o nome de uma conta mudou. Quem guarda texto com o nome anterior o retira."""

    usuario_id: uuid.UUID
    # Só em memória, e fora do `repr`, para não sair em erro nem em log.
    nome_anterior: str = field(repr=False)


@dataclass(frozen=True)
class AnonimizacaoPedida:
    """Evento de integração, antes de qualquer mudança: quem tem motivo para impedir levanta o erro."""

    usuario_id: uuid.UUID


@dataclass(frozen=True)
class UsuarioAnonimizado:
    """Evento de integração: os dados pessoais da conta saíram do cadastro, sem volta."""

    usuario_id: uuid.UUID


def _info(usuario: Usuario) -> UsuarioInfo:
    return UsuarioInfo(
        id=usuario.id,
        nome=usuario.nome,
        nome_de_usuario=usuario.nome_de_usuario,
        email=usuario.email,
        admin=usuario.admin,
        ativo=usuario.is_active,
    )


def usuario_por_id(usuario_id: uuid.UUID) -> UsuarioInfo | None:
    usuario = Usuario.objects.filter(pk=usuario_id).first()
    return _info(usuario) if usuario else None


def usuarios_por_ids(usuario_ids: Iterable[uuid.UUID]) -> dict[uuid.UUID, UsuarioInfo]:
    """Os usuários dos IDs recebidos, ativos ou não, numa consulta só. Quem não existe fica de fora."""
    return {u.id: _info(u) for u in Usuario.objects.filter(pk__in=set(usuario_ids))}


def dados_do_perfil(usuario_id: uuid.UUID) -> PerfilInfo | None:
    """Os dados do perfil de qualquer usuário, ativo ou não. Só leitura; quem pode ver é do chamador."""
    usuario = Usuario.objects.filter(pk=usuario_id).first()
    if usuario is None:
        return None
    return PerfilInfo(
        id=usuario.id,
        nome=usuario.nome,
        nome_de_usuario=usuario.nome_de_usuario,
        email=usuario.email,
        telefone=usuario.telefone,
        admin=usuario.admin,
        ativo=usuario.is_active,
        cadastrado_em=usuario.criado_em,
    )


def admins_ativos() -> list[UsuarioInfo]:
    return [_info(u) for u in Usuario.objects.filter(admin=True, situacao=Situacao.ATIVO)]


def usuarios_ativos() -> list[UsuarioInfo]:
    """Todos os usuários ativos, ordenados por nome. Quem pode consultar é decisão do chamador."""
    return [_info(u) for u in Usuario.objects.filter(situacao=Situacao.ATIVO).order_by("nome", "id")]


def ids_ativos(usuario_ids: Iterable[uuid.UUID]) -> set[uuid.UUID]:
    """Dos IDs recebidos, os que são de usuários ativos."""
    return set(
        Usuario.objects.filter(pk__in=list(usuario_ids), situacao=Situacao.ATIVO).values_list("id", flat=True)
    )


def ids_por_nome(busca: str) -> list[uuid.UUID]:
    """Os usuários, ativos ou não, cujo nome contém o texto. Só pelo nome: é o que as listas mostram."""
    return list(Usuario.objects.filter(contem(busca, "nome")).values_list("id", flat=True))


def sessao_do_aplicativo_vale(sessao_id: uuid.UUID, *, agora: datetime) -> bool:
    """Se a sessão existe, não foi encerrada, está dentro do prazo em `agora` e o usuário está ativo.

    Só leitura, pelo modelo e pelas regras do domínio: não importa os serviços (sem ciclo com eles).
    """
    sessao = SessaoDoAplicativo.objects.select_related("usuario").filter(pk=sessao_id).first()
    if sessao is None:
        return False
    return sessao.usuario.is_active and regras_da_sessao.vale(
        agora=agora, ultimo_uso_em=sessao.ultimo_uso_em, encerrada_em=sessao.encerrada_em
    )


def id_da_sessao_do_aplicativo(credencial: object) -> uuid.UUID | None:
    """O ID da sessão do aplicativo que autenticou a requisição, ou None na sessão do site e sem login.

    Recebe a credencial da requisição (o `request.auth` do DRF), e não a requisição: a API pública não depende
    do DRF, e quem chama não precisa conhecer o modelo da sessão (ADR-024).
    """
    return credencial.id if isinstance(credencial, SessaoDoAplicativo) else None


def travar_admin_e_usuarios(ator_id: uuid.UUID, *usuario_ids: uuid.UUID) -> None:
    """Trava o ator e os usuários até o fim da transação e confere se o ator é admin ativo (RN-024)."""
    autorizacao.travar_admin_e_usuarios(ator_id, *usuario_ids)


def historico_com_nomes(item_tipo: str, item_id: uuid.UUID) -> list[RegistroDoHistorico]:
    """O histórico de um item, do mais recente para o mais antigo, com o nome de quem agiu."""
    return com_nomes(item_tipo, item_id)


# Se um texto traz o nome inteiro de alguém: "Ana" não é citada em "semana".
cita_nome = anonimizacao.cita

# Portas de consulta que `permissoes` preenche ao iniciar (adendo 1 da ADR-003).
registrar_portas = portas.registrar
restaurar_portas = portas.restaurar
pode_gerenciar_convites = portas.pode_gerenciar_convites
usuarios_com_cargo = portas.usuarios_com_cargo

__all__ = (
    "AnonimizacaoPedida",
    "Ator",
    "CadastroConcluido",
    "NomeDoUsuarioTrocado",
    "PapelDeAdminAlterado",
    "RegistroDoHistorico",
    "SessaoDoAplicativoEncerrada",
    "UsuarioAnonimizado",
    "UsuarioDesativado",
    "UsuarioInfo",
    "admins_ativos",
    "cita_nome",
    "historico_com_nomes",
    "id_da_sessao_do_aplicativo",
    "ids_ativos",
    "ids_por_nome",
    "pode_gerenciar_convites",
    "registrar_portas",
    "restaurar_portas",
    "sessao_do_aplicativo_vale",
    "travar_admin_e_usuarios",
    "usuario_por_id",
    "usuarios_ativos",
    "usuarios_com_cargo",
    "usuarios_por_ids",
)
