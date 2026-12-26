"""Serviços dos estilos do clube: criar, editar, desativar e reativar (`RN-043` a `RN-047`).

Toda escrita trava a linha única da configuração da marca, que serve de fila: quem chega depois lê o que a
outra já gravou. As restrições do banco são a segunda barreira.
"""

import uuid
from collections.abc import Callable
from typing import Any

from django.db import IntegrityError, transaction
from django.db.models import Value
from django.db.models.functions import Lower

from auditoria import public as auditoria
from kernel.errors import BusinessError
from marca.domain.cores import normalizar_hex
from marca.domain.estilos import normalizar_nome_do_estilo, validar_base_do_estilo
from marca.models import RESTRICAO_DA_VAGA, RESTRICAO_DO_NOME, VAGAS, EstiloDoClube
from marca.services.ativos import exigir_permissao_gerenciar
from marca.services.configuracao import _obter_ou_criar_singleton_travado


def _limite_atingido() -> BusinessError:
    return BusinessError(
        "LIMITE_DE_ESTILOS_ATIVOS",
        "Já há dois estilos em uso. Desative um para criar ou reativar outro.",
        status=409,
    )


def _nome_em_uso() -> BusinessError:
    return BusinessError(
        "NOME_DE_ESTILO_EM_USO",
        "Já existe um estilo em uso com este nome. Escolha outro.",
        status=409,
    )


def _validar(*, nome: str, base: str, cor: str) -> dict[str, str]:
    """Os três campos normalizados, ou a recusa com o motivo de cada campo inválido."""
    regras: dict[str, tuple[Callable[[str], str], str]] = {
        "nome": (normalizar_nome_do_estilo, nome),
        "base": (lambda valor: validar_base_do_estilo(valor).value, base),
        "cor": (normalizar_hex, cor),
    }
    limpos: dict[str, str] = {}
    erros: dict[str, list[str]] = {}
    for campo, (regra, valor) in regras.items():
        try:
            limpos[campo] = regra(valor)
        except ValueError as erro:
            erros[campo] = [str(erro)]
    if erros:
        raise BusinessError("VALIDATION_ERROR", "Os dados enviados são inválidos.", status=400, details=erros)
    return limpos


def _travar_e_obter(estilo_id: uuid.UUID) -> EstiloDoClube:
    _obter_ou_criar_singleton_travado()
    estilo = EstiloDoClube.objects.filter(id=estilo_id).first()
    if estilo is None:
        raise BusinessError("NOT_FOUND", "Estilo não encontrado.", status=404)
    return estilo


def _vaga_livre() -> int:
    ocupadas = set(EstiloDoClube.objects.filter(vaga__isnull=False).values_list("vaga", flat=True))
    livre = next((vaga for vaga in VAGAS if vaga not in ocupadas), None)
    if livre is None:
        raise _limite_atingido()
    return livre


def _exigir_nome_livre(estilo: EstiloDoClube) -> None:
    # O banco compara, com a mesma função do índice único: as duas barreiras concordam sobre maiúsculas.
    outros = EstiloDoClube.objects.filter(vaga__isnull=False).exclude(id=estilo.id)
    if outros.annotate(minusculo=Lower("nome")).filter(minusculo=Lower(Value(estilo.nome))).exists():
        raise _nome_em_uso()


def _gravar(estilo: EstiloDoClube, *, ator_id: uuid.UUID, acao: str, dados: dict[str, Any]) -> EstiloDoClube:
    estilo.atualizado_por_id = ator_id
    try:
        with transaction.atomic():
            estilo.save()
    except IntegrityError as erro:
        restricao = getattr(getattr(erro.__cause__, "diag", None), "constraint_name", None)
        if restricao == RESTRICAO_DA_VAGA:
            raise _limite_atingido() from erro
        if restricao == RESTRICAO_DO_NOME:
            raise _nome_em_uso() from erro
        raise
    auditoria.registrar(ator_id=ator_id, acao=acao, item_tipo="marca.estilo", item_id=estilo.id, dados=dados)
    return estilo


@transaction.atomic
def criar_estilo(*, ator_id: uuid.UUID, nome: str, base: str, cor: str) -> EstiloDoClube:
    """Cria o estilo já ativo, na menor vaga livre."""
    exigir_permissao_gerenciar(ator_id)
    dados = _validar(nome=nome, base=base, cor=cor)
    _obter_ou_criar_singleton_travado()
    estilo = EstiloDoClube(**dados, vaga=_vaga_livre(), criado_por_id=ator_id)
    _exigir_nome_livre(estilo)
    return _gravar(estilo, ator_id=ator_id, acao="ESTILO_CRIADO", dados=dados)


@transaction.atomic
def editar_estilo(
    *, ator_id: uuid.UUID, estilo_id: uuid.UUID, nome: str, base: str, cor: str
) -> EstiloDoClube:
    """Muda nome, fundo e cor, também do desativado. Sem mudança, não grava nem audita."""
    exigir_permissao_gerenciar(ator_id)
    dados = _validar(nome=nome, base=base, cor=cor)
    estilo = _travar_e_obter(estilo_id)
    anteriores = {"nome": estilo.nome, "base": estilo.base, "cor": estilo.cor}
    if dados == anteriores:
        return estilo
    estilo.nome, estilo.base, estilo.cor = dados["nome"], dados["base"], dados["cor"]
    if estilo.ativo:
        _exigir_nome_livre(estilo)
    registro = {**dados, **{f"{campo}_anterior": valor for campo, valor in anteriores.items()}}
    return _gravar(estilo, ator_id=ator_id, acao="ESTILO_ALTERADO", dados=registro)


@transaction.atomic
def desativar_estilo(*, ator_id: uuid.UUID, estilo_id: uuid.UUID) -> EstiloDoClube:
    """Libera a vaga. O estilo continua guardado, para reativar depois."""
    exigir_permissao_gerenciar(ator_id)
    estilo = _travar_e_obter(estilo_id)
    if not estilo.ativo:
        return estilo
    estilo.vaga = None
    return _gravar(estilo, ator_id=ator_id, acao="ESTILO_DESATIVADO", dados={"nome": estilo.nome})


@transaction.atomic
def reativar_estilo(*, ator_id: uuid.UUID, estilo_id: uuid.UUID) -> EstiloDoClube:
    """Ocupa a menor vaga livre, se o nome não estiver com outro ativo."""
    exigir_permissao_gerenciar(ator_id)
    estilo = _travar_e_obter(estilo_id)
    if estilo.ativo:
        return estilo
    estilo.vaga = _vaga_livre()
    _exigir_nome_livre(estilo)
    return _gravar(estilo, ator_id=ator_id, acao="ESTILO_REATIVADO", dados={"nome": estilo.nome})
