"""Serviços dos estilos do clube: ler, criar, editar, desativar e reativar (`RN-043` a `RN-047`).

Toda escrita trava a linha única da configuração da marca, que serve de fila: quem chega depois lê o que a
outra já gravou. As restrições do banco são a segunda barreira.
"""

import uuid
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from django.db import IntegrityError, transaction
from django.db.models import F, Value
from django.db.models.functions import Lower

from auditoria import public as auditoria
from kernel.errors import BusinessError
from marca.domain.cores import COR_SECUNDARIA_PADRAO, normalizar_hex
from marca.domain.estilos import (
    BaseDoEstilo,
    SinalDeSituacao,
    cor_ajustada,
    derivar_estilo,
    normalizar_nome_do_estilo,
    sinal_parecido,
    validar_base_do_estilo,
)
from marca.models import RESTRICAO_DA_VAGA, RESTRICAO_DO_NOME, VAGAS, ConfiguracaoDeMarca, EstiloDoClube
from marca.services.ativos import exigir_permissao_gerenciar
from marca.services.configuracao import _obter_ou_criar_singleton_travado


@dataclass(frozen=True)
class EstiloPublico:
    """O que qualquer pessoa lê de um estilo ativo, mesmo sem ter entrado."""

    id: uuid.UUID
    nome: str
    base: str
    cor: str
    tokens: Mapping[str, str]
    marca_no_destaque: str


@dataclass(frozen=True)
class EstiloDaGestao(EstiloPublico):
    """O que quem administra a marca lê a mais, também dos desativados."""

    ativo: bool
    sinal_parecido: SinalDeSituacao | None


@dataclass(frozen=True)
class PreviaDoEstilo:
    """As cores que um estilo teria se fosse salvo, e os avisos de quem o edita."""

    tokens: Mapping[str, str]
    marca_no_destaque: str
    cor_ajustada: str | None
    sinal_parecido: SinalDeSituacao | None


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


_REGRAS: dict[str, Callable[[str], str]] = {
    "nome": normalizar_nome_do_estilo,
    "base": lambda valor: validar_base_do_estilo(valor).value,
    "cor": normalizar_hex,
}


def _validar(**campos: str) -> dict[str, str]:
    """Os campos normalizados, ou a recusa com o motivo de cada campo inválido."""
    limpos: dict[str, str] = {}
    erros: dict[str, list[str]] = {}
    for campo, valor in campos.items():
        try:
            limpos[campo] = _REGRAS[campo](valor)
        except ValueError as erro:
            erros[campo] = [str(erro)]
    if erros:
        raise BusinessError("VALIDATION_ERROR", "Os dados enviados são inválidos.", status=400, details=erros)
    return limpos


def _secundaria_do_clube() -> str:
    gravada = ConfiguracaoDeMarca.objects.filter(singleton=True).values_list("cor_secundaria", flat=True)
    return gravada.first() or COR_SECUNDARIA_PADRAO


def _publico(estilo: EstiloDoClube, secundaria: str) -> EstiloPublico:
    cores = derivar_estilo(estilo.cor, secundaria, BaseDoEstilo(estilo.base))
    return EstiloPublico(
        id=estilo.id,
        nome=estilo.nome,
        base=estilo.base,
        cor=estilo.cor,
        tokens=cores.tokens,
        marca_no_destaque=cores.marca_no_destaque,
    )


def estilos_ativos(secundaria: str) -> list[EstiloPublico]:
    """Os estilos que aparecem para todos, na ordem das vagas, com a secundária do clube já lida."""
    ativos = EstiloDoClube.objects.filter(vaga__isnull=False).order_by("vaga")
    return [_publico(estilo, secundaria) for estilo in ativos]


def para_a_gestao(estilos: Iterable[EstiloDoClube]) -> list[EstiloDaGestao]:
    """Os estilos com as cores calculadas e o aviso de cor parecida."""
    secundaria = _secundaria_do_clube()
    return [
        EstiloDaGestao(
            **vars(_publico(estilo, secundaria)),
            ativo=estilo.ativo,
            sinal_parecido=sinal_parecido(estilo.cor, BaseDoEstilo(estilo.base)),
        )
        for estilo in estilos
    ]


def listar_estilos(*, ator_id: uuid.UUID) -> list[EstiloDaGestao]:
    """Todos: os ativos na ordem das vagas e, depois, os desativados, do mais novo ao mais antigo."""
    exigir_permissao_gerenciar(ator_id)
    return para_a_gestao(EstiloDoClube.objects.order_by(F("vaga").asc(nulls_last=True), "-criado_em", "-id"))


def previa_do_estilo(*, ator_id: uuid.UUID, base: str, cor: str) -> PreviaDoEstilo:
    """Calcula o que o estilo mostraria, sem gravar nada."""
    exigir_permissao_gerenciar(ator_id)
    dados = _validar(base=base, cor=cor)
    fundo = BaseDoEstilo(dados["base"])
    cores = derivar_estilo(dados["cor"], _secundaria_do_clube(), fundo)
    return PreviaDoEstilo(
        tokens=cores.tokens,
        marca_no_destaque=cores.marca_no_destaque,
        cor_ajustada=cor_ajustada(dados["cor"], cores),
        sinal_parecido=sinal_parecido(dados["cor"], fundo),
    )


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
