"""Perguntas sobre o que um usuário pode. É o que a API pública do módulo expõe.

Não há cache: cada pergunta consulta o banco, e por isso uma mudança vale na requisição seguinte (RF-021).
"""

import uuid
from collections.abc import Iterable
from dataclasses import dataclass

from django.db.models import Q

from acesso import public as acesso
from kernel.errors import BusinessError
from permissoes import catalogo
from permissoes.domain import autorizacao as dominio_autorizacao
from permissoes.domain.resolucao import ACESSO_TOTAL, Fatos, Grupo, Origem, resolver_permissoes
from permissoes.models import AlvoDaConcessao, Cargo, Classificacao, Concessao, Setor
from permissoes.services.autorizacao import exigir_admin


@dataclass(frozen=True)
class ItemInfo:
    """Um cargo ou setor, para os outros módulos. Não é o modelo persistido."""

    id: uuid.UUID
    nome: str
    ativo: bool


@dataclass(frozen=True)
class ClassificacaoInfo:
    cargo: ItemInfo
    setores: tuple[ItemInfo, ...]


@dataclass(frozen=True)
class PermissaoDoUsuario:
    codigo: str
    nome: str
    origens: tuple[Origem, ...]


@dataclass(frozen=True)
class DetalheDoUsuario:
    """O que o painel e a página inicial mostram: classificação e permissões com origens."""

    cargo: ItemInfo | None
    setores: tuple[ItemInfo, ...]
    permissoes: tuple[PermissaoDoUsuario, ...]


@dataclass(frozen=True)
class AcessoTotalInfo:
    """Situação da concessão individual ativa de acesso total do usuário (RF-169)."""

    concedido: bool
    concessao_id: uuid.UUID | None


@dataclass(frozen=True)
class DetalheDoUsuarioParaAdmin(DetalheDoUsuario):
    """Detalhe de um usuário para o admin: inclui `acesso_total` e `acoes` (RF-169, ADR-026)."""

    acesso_total: AcessoTotalInfo
    acoes: tuple[str, ...]


@dataclass(frozen=True)
class ReferenciaInfo:
    """Um cargo, setor ou usuário ativo projetado só em `id` e `nome` (RF-169)."""

    id: uuid.UUID
    nome: str


@dataclass(frozen=True)
class ReferenciasDePermissoes:
    """Listas ativas usadas para classificar usuários e conceder permissões (RF-169)."""

    cargos: tuple[ReferenciaInfo, ...]
    setores: tuple[ReferenciaInfo, ...]
    usuarios: tuple[ReferenciaInfo, ...]


def le_gestao(usuario_id: uuid.UUID) -> bool:
    """Lê os dados de gestão quem é admin ativo, ou é ativo e tem cargo ativo (PER-R10)."""
    return usuario_id in quem_le_gestao([usuario_id])


def quem_le_gestao(usuario_ids: Iterable[uuid.UUID]) -> set[uuid.UUID]:
    """Dos IDs recebidos, os que leem os dados de gestão. No máximo duas consultas para todos."""
    ativos = {u.id: u.admin for u in acesso.usuarios_por_ids(usuario_ids).values() if u.ativo}
    admins = {usuario_id for usuario_id, admin in ativos.items() if admin}
    demais = ativos.keys() - admins
    if not demais:
        return admins
    com_cargo = Classificacao.objects.filter(usuario_id__in=demais, cargo__ativo=True)
    return admins | set(com_cargo.values_list("usuario_id", flat=True))


def nomes_de(usuario_ids: Iterable[uuid.UUID]) -> dict[uuid.UUID, str]:
    """O nome no cadastro de cada ID, ativo ou não, numa consulta só. Quem não existe fica de fora."""
    return {u.id: u.nome for u in acesso.usuarios_por_ids(usuario_ids).values()}


def usuarios_ativos_com_cargo() -> list[uuid.UUID]:
    """IDs dos diretores ativos que têm cargo ativo."""
    candidatos = list(Classificacao.objects.filter(cargo__ativo=True).values_list("usuario_id", flat=True))
    ativos = acesso.ids_ativos(candidatos)
    return [uid for uid in candidatos if uid in ativos]


def _permissoes_por_grupo(concessoes: list[Concessao], campo: str) -> dict[uuid.UUID, frozenset[str]]:
    por_grupo: dict[uuid.UUID, set[str]] = {}
    for concessao in concessoes:
        grupo_id = getattr(concessao, campo)
        if grupo_id is not None:
            por_grupo.setdefault(grupo_id, set()).add(concessao.permissao)
    return {grupo_id: frozenset(codigos) for grupo_id, codigos in por_grupo.items()}


def permissoes_de(usuario_id: uuid.UUID) -> dict[str, list[Origem]]:
    """Cada permissão do usuário com todas as origens dela (PER-R01 a PER-R05). Usuário inexistente: `{}`."""
    return _permissoes_de_cada([usuario_id]).get(usuario_id, {})


def _permissoes_de_cada(usuario_ids: Iterable[uuid.UUID]) -> dict[uuid.UUID, dict[str, list[Origem]]]:
    """As permissões de cada usuário que existe. O número de consultas não depende de quantos são."""
    usuarios = acesso.usuarios_por_ids(usuario_ids)
    if not usuarios:
        return {}
    classificacoes = {
        c.usuario_id: c
        for c in Classificacao.objects.select_related("cargo")
        .prefetch_related("setores")
        .filter(pk__in=usuarios)
    }
    setores = {uid: list(c.setores.all()) for uid, c in classificacoes.items()}

    de_quem_e = Q(alvo_tipo=AlvoDaConcessao.USUARIO, usuario_id__in=usuarios)
    if classificacoes:
        cargo_ids = {c.cargo_id for c in classificacoes.values()}
        de_quem_e |= Q(alvo_tipo=AlvoDaConcessao.CARGO, cargo_id__in=cargo_ids)
    if setor_ids := {setor.id for lista in setores.values() for setor in lista}:
        de_quem_e |= Q(alvo_tipo=AlvoDaConcessao.SETOR, setor_id__in=setor_ids)
    concessoes = list(Concessao.objects.filter(de_quem_e, revogada_em__isnull=True))
    dos_cargos = _permissoes_por_grupo(concessoes, "cargo_id")
    dos_setores = _permissoes_por_grupo(concessoes, "setor_id")
    individuais = _permissoes_por_grupo(concessoes, "usuario_id")
    do_catalogo = catalogo.mapa_para_resolucao()

    def grupo(item: Cargo | Setor, concedidas: dict[uuid.UUID, frozenset[str]]) -> Grupo:
        return Grupo(item.id, item.nome, item.ativo, concedidas.get(item.id, frozenset()))

    return {
        uid: resolver_permissoes(
            Fatos(
                ativo=usuario.ativo,
                admin=usuario.admin,
                catalogo=do_catalogo,
                cargo=grupo(classificacoes[uid].cargo, dos_cargos) if uid in classificacoes else None,
                setores=[grupo(setor, dos_setores) for setor in setores.get(uid, [])],
                individuais=individuais.get(uid, frozenset()),
            )
        )
        for uid, usuario in usuarios.items()
    }


def nome_da_permissao(codigo: str) -> str | None:
    """O nome de uma permissão do catálogo, para quem monta um texto sobre ela. Desconhecida: `None`."""
    return next((p.nome for p in catalogo.listar() if p.codigo == codigo), None)


def pode(usuario_id: uuid.UUID, codigo: str) -> bool:
    return codigo in permissoes_de(usuario_id)


def quem_pode(codigo: str) -> list[uuid.UUID]:
    """IDs dos usuários ativos que têm a permissão, admins incluídos.

    Reúne os candidatos pelas três origens e confirma cada um com a mesma função que responde a `pode`.
    """
    if not catalogo.conhecida(codigo):
        return []
    candidatos = {admin.id for admin in acesso.admins_ativos()}

    ativas = Concessao.objects.filter(revogada_em__isnull=True)
    individuais = ativas.filter(
        alvo_tipo=AlvoDaConcessao.USUARIO, permissao__in=(codigo, ACESSO_TOTAL)
    ).values_list("usuario_id", flat=True)
    candidatos |= {uid for uid in individuais if uid is not None}
    cargos = ativas.filter(alvo_tipo=AlvoDaConcessao.CARGO, permissao=codigo).values("cargo_id")
    setores = ativas.filter(alvo_tipo=AlvoDaConcessao.SETOR, permissao=codigo).values("setor_id")
    candidatos |= set(Classificacao.objects.filter(cargo_id__in=cargos).values_list("usuario_id", flat=True))
    candidatos |= set(Classificacao.objects.filter(setores__in=setores).values_list("usuario_id", flat=True))

    return sorted(uid for uid, dele in _permissoes_de_cada(candidatos).items() if codigo in dele)


def _item(item: Cargo | Setor) -> ItemInfo:
    return ItemInfo(id=item.id, nome=item.nome, ativo=item.ativo)


def setor_por_id(setor_id: uuid.UUID) -> ItemInfo | None:
    """Resumo de um setor por id, ativo ou inativo (None se não existir)."""
    setor = Setor.objects.filter(pk=setor_id).first()
    return _item(setor) if setor is not None else None


def listar_setores_ativos() -> list[ItemInfo]:
    """Todos os setores ativos, ordenados pelo nome."""
    return [_item(item) for item in Setor.objects.filter(ativo=True).order_by("nome")]


def classificacao_de(usuario_id: uuid.UUID) -> ClassificacaoInfo | None:
    classificacao = (
        Classificacao.objects.select_related("cargo")
        .prefetch_related("setores")
        .filter(pk=usuario_id)
        .first()
    )
    if classificacao is None:
        return None
    return ClassificacaoInfo(
        cargo=_item(classificacao.cargo),
        setores=tuple(_item(s) for s in classificacao.setores.all()),
    )


def _montar_detalhe(usuario_id: uuid.UUID) -> DetalheDoUsuario:
    info = classificacao_de(usuario_id)
    nomes = {p.codigo: p.nome for p in catalogo.listar()}
    return DetalheDoUsuario(
        cargo=info.cargo if info else None,
        setores=info.setores if info else (),
        permissoes=tuple(
            PermissaoDoUsuario(codigo, nomes[codigo], tuple(origens))
            for codigo, origens in sorted(permissoes_de(usuario_id).items())
        ),
    )


def detalhe_de(usuario_id: uuid.UUID) -> DetalheDoUsuario:
    """Classificação e permissões com origens de um usuário. Usuário inexistente: `NOT_FOUND`."""
    if acesso.usuario_por_id(usuario_id) is None:
        raise BusinessError("NOT_FOUND", "Usuário não encontrado.", status=404)
    return _montar_detalhe(usuario_id)


def detalhe_para_admin(ator_id: uuid.UUID, usuario_id: uuid.UUID) -> DetalheDoUsuarioParaAdmin:
    """O detalhe de outro usuário é só do admin (PER-R09); a rota exige e o serviço confere de novo."""
    exigir_admin(ator_id)
    usuario = acesso.usuario_por_id(usuario_id)
    if usuario is None:
        raise BusinessError("NOT_FOUND", "Usuário não encontrado.", status=404)
    detalhe = _montar_detalhe(usuario_id)
    concessao_total = Concessao.objects.filter(
        permissao=ACESSO_TOTAL,
        alvo_tipo=AlvoDaConcessao.USUARIO,
        usuario_id=usuario_id,
        revogada_em__isnull=True,
    ).first()
    acoes = dominio_autorizacao.acoes_do_detalhe(
        alvo_ativo=usuario.ativo,
        tem_acesso_total=concessao_total is not None,
        ator_ativo=True,
        ator_admin=True,
    )
    return DetalheDoUsuarioParaAdmin(
        cargo=detalhe.cargo,
        setores=detalhe.setores,
        permissoes=detalhe.permissoes,
        acesso_total=AcessoTotalInfo(
            concedido=concessao_total is not None,
            concessao_id=concessao_total.id if concessao_total is not None else None,
        ),
        acoes=acoes,
    )


def referencias(ator_id: uuid.UUID) -> ReferenciasDePermissoes:
    """Cargos ativos, setores ativos e usuários ativos ordenados por nome, só para o admin (RF-169)."""
    exigir_admin(ator_id)
    cargos = tuple(
        ReferenciaInfo(id=c.id, nome=c.nome) for c in Cargo.objects.filter(ativo=True).order_by("nome", "id")
    )
    setores = tuple(
        ReferenciaInfo(id=s.id, nome=s.nome) for s in Setor.objects.filter(ativo=True).order_by("nome", "id")
    )
    usuarios = tuple(ReferenciaInfo(id=u.id, nome=u.nome) for u in acesso.usuarios_ativos())
    return ReferenciasDePermissoes(cargos=cargos, setores=setores, usuarios=usuarios)
