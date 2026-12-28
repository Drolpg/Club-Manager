"""Serviços de leitura, atualização, restauração e histórico da configuração de marca."""

import uuid
from dataclasses import dataclass
from typing import Any

from django.core.files.storage import default_storage
from django.db import IntegrityError, transaction

from auditoria import public as auditoria
from kernel.errors import BusinessError
from marca.domain.ativos import SLOTS_DE_ICONE, TipoDeAtivo
from marca.domain.cores import (
    COR_ACENTO_PADRAO,
    COR_PRIMARIA_PADRAO,
    COR_SECUNDARIA_PADRAO,
    NOME_PADRAO,
    TEMA_PADRAO,
    derivar_temas,
    normalizar_hex,
    validar_nome_do_clube,
    validar_tema,
)
from marca.models import AtivoDeMarca, ConfiguracaoDeMarca
from marca.services.ativos import exigir_permissao_gerenciar
from permissoes import public as permissoes


class _NaoInformado:
    pass


NAO_INFORMADO = _NaoInformado()

_CAMPO_MODELO_ICONE: dict[str, str] = {
    "inicio": "icone_inicio",
    "aprovacoes": "icone_aprovacoes",
    "financeiro": "icone_financeiro",
    "eventos": "icone_eventos",
    "comunicacao": "icone_comunicacao",
    "relatorios": "icone_relatorios",
}
_TIPO_ICONE_POR_SLOT: dict[str, TipoDeAtivo] = {
    "inicio": TipoDeAtivo.ICONE_INICIO,
    "aprovacoes": TipoDeAtivo.ICONE_APROVACOES,
    "financeiro": TipoDeAtivo.ICONE_FINANCEIRO,
    "eventos": TipoDeAtivo.ICONE_EVENTOS,
    "comunicacao": TipoDeAtivo.ICONE_COMUNICACAO,
    "relatorios": TipoDeAtivo.ICONE_RELATORIOS,
}


@dataclass(frozen=True)
class MarcaPublica:
    """Identidade vigente da instalação e temas derivados (somente leitura)."""

    nome_do_clube: str
    cor_primaria: str
    cor_secundaria: str
    cor_acento: str
    tema_padrao: str
    escudo_ativo_id: uuid.UUID | None
    simbolo_secundario_ativo_id: uuid.UUID | None
    icones_ativos_ids: dict[str, uuid.UUID | None]
    temas: dict[str, dict[str, str]]
    avisos_contraste: tuple[dict[str, str | float], ...]


@dataclass(frozen=True)
class MarcaParaPdf:
    """Identidade mínima entregue ao módulo `relatorios` para cabeçalho de PDFs."""

    nome_do_clube: str
    cor_primaria: str
    escudo_bytes: bytes | None
    escudo_mime: str | None


def _montar_marca_publica(config: ConfiguracaoDeMarca | None) -> MarcaPublica:
    if config is None:
        nome = NOME_PADRAO
        primaria = COR_PRIMARIA_PADRAO
        secundaria = COR_SECUNDARIA_PADRAO
        acento = COR_ACENTO_PADRAO
        tema = TEMA_PADRAO
        escudo_id: uuid.UUID | None = None
        simbolo_id: uuid.UUID | None = None
        icones_ids: dict[str, uuid.UUID | None] = dict.fromkeys(SLOTS_DE_ICONE)
    else:
        nome = config.nome_do_clube
        primaria = config.cor_primaria
        secundaria = config.cor_secundaria
        acento = config.cor_acento
        tema = config.tema_padrao
        escudo_id = config.escudo_id
        simbolo_id = config.simbolo_secundario_id
        icones_ids = {slot: getattr(config, f"{campo}_id") for slot, campo in _CAMPO_MODELO_ICONE.items()}

    derivados = derivar_temas(primaria, secundaria, acento)
    return MarcaPublica(
        nome_do_clube=nome,
        cor_primaria=primaria,
        cor_secundaria=secundaria,
        cor_acento=acento,
        tema_padrao=tema,
        escudo_ativo_id=escudo_id,
        simbolo_secundario_ativo_id=simbolo_id,
        icones_ativos_ids=icones_ids,
        temas=derivados.temas,
        avisos_contraste=tuple(aviso.para_dict() for aviso in derivados.avisos),
    )


def _obter_ou_criar_singleton_travado() -> ConfiguracaoDeMarca:
    config = ConfiguracaoDeMarca.objects.select_for_update().filter(singleton=True).first()
    if config is not None:
        return config
    try:
        with transaction.atomic():
            return ConfiguracaoDeMarca.objects.create(singleton=True)
    except IntegrityError:
        return ConfiguracaoDeMarca.objects.select_for_update().get(singleton=True)


def _validar_ativo_slot(
    ativo_id: uuid.UUID | None, *, tipo_esperado: TipoDeAtivo, campo: str
) -> AtivoDeMarca | None:
    if ativo_id is None:
        return None
    ativo = AtivoDeMarca.objects.filter(id=ativo_id).first()
    if ativo is None:
        raise BusinessError(
            "VALIDATION_ERROR",
            "Os dados enviados são inválidos.",
            status=400,
            details={campo: ["Ativo de marca não encontrado."]},
        )
    if ativo.tipo != tipo_esperado.value:
        raise BusinessError(
            "VALIDATION_ERROR",
            "Os dados enviados são inválidos.",
            status=400,
            details={campo: [f"O ativo informado deve ser do tipo {tipo_esperado.value}."]},
        )
    return ativo


def _validar_escalares(
    *,
    nome_do_clube: str,
    cor_primaria: str,
    cor_secundaria: str,
    cor_acento: str,
    tema_padrao: str,
) -> tuple[str, str, str, str, str]:
    erros: dict[str, list[str]] = {}
    nome_limpo = nome_do_clube
    p_limpa = cor_primaria
    s_limpa = cor_secundaria
    a_limpa = cor_acento
    t_limpo = tema_padrao

    try:
        nome_limpo = validar_nome_do_clube(nome_do_clube)
    except ValueError as err:
        erros["nome_do_clube"] = [str(err)]
    for campo, valor in (
        ("cor_primaria", cor_primaria),
        ("cor_secundaria", cor_secundaria),
        ("cor_acento", cor_acento),
    ):
        try:
            normalizado = normalizar_hex(valor)
            if campo == "cor_primaria":
                p_limpa = normalizado
            elif campo == "cor_secundaria":
                s_limpa = normalizado
            else:
                a_limpa = normalizado
        except ValueError as err:
            erros[campo] = [str(err)]
    try:
        t_limpo = validar_tema(tema_padrao)
    except ValueError as err:
        erros["tema_padrao"] = [str(err)]

    if erros:
        raise BusinessError(
            "VALIDATION_ERROR",
            "Os dados enviados são inválidos.",
            status=400,
            details=erros,
        )
    return nome_limpo, p_limpa, s_limpa, a_limpa, t_limpo


def obter_configuracao_vigente() -> MarcaPublica:
    """Lê a configuração vigente ou retorna o padrão neutro sem escrever no banco."""
    config = ConfiguracaoDeMarca.objects.filter(singleton=True).first()
    return _montar_marca_publica(config)


def obter_marca_para_pdf() -> MarcaParaPdf:
    """Fornece nome, cor primária e bytes do escudo (se houver) com fallback seguro."""
    config = ConfiguracaoDeMarca.objects.select_related("escudo").filter(singleton=True).first()
    if config is None:
        return MarcaParaPdf(
            nome_do_clube=NOME_PADRAO,
            cor_primaria=COR_PRIMARIA_PADRAO,
            escudo_bytes=None,
            escudo_mime=None,
        )

    escudo_bytes: bytes | None = None
    escudo_mime: str | None = None
    if config.escudo is not None:
        try:
            if default_storage.exists(config.escudo.chave):
                with default_storage.open(config.escudo.chave, "rb") as stream:
                    escudo_bytes = stream.read()
                escudo_mime = config.escudo.mime
        except OSError:
            escudo_bytes = None
            escudo_mime = None

    return MarcaParaPdf(
        nome_do_clube=config.nome_do_clube,
        cor_primaria=config.cor_primaria,
        escudo_bytes=escudo_bytes,
        escudo_mime=escudo_mime,
    )


def atualizar_configuracao(
    *,
    ator_id: uuid.UUID | None,
    nome_do_clube: str,
    cor_primaria: str,
    cor_secundaria: str,
    cor_acento: str,
    tema_padrao: str,
    escudo_id: uuid.UUID | _NaoInformado | None = NAO_INFORMADO,
    simbolo_secundario_id: uuid.UUID | _NaoInformado | None = NAO_INFORMADO,
    icones_ids: dict[str, uuid.UUID | None] | _NaoInformado = NAO_INFORMADO,
) -> MarcaPublica:
    """Valida dados e ativos, atualiza o singleton vigente e audita na mesma transação."""
    exigir_permissao_gerenciar(ator_id)
    nome, primaria, secundaria, acento, tema = _validar_escalares(
        nome_do_clube=nome_do_clube,
        cor_primaria=cor_primaria,
        cor_secundaria=cor_secundaria,
        cor_acento=cor_acento,
        tema_padrao=tema_padrao,
    )

    if not isinstance(icones_ids, _NaoInformado):
        extras = set(icones_ids.keys()) - set(SLOTS_DE_ICONE)
        if extras:
            raise BusinessError(
                "VALIDATION_ERROR",
                "Os dados enviados são inválidos.",
                status=400,
                details={"icones": [f"Slots de ícone desconhecidos: {', '.join(sorted(extras))}."]},
            )

    escudo_obj: AtivoDeMarca | _NaoInformado | None = NAO_INFORMADO
    if not isinstance(escudo_id, _NaoInformado):
        escudo_obj = _validar_ativo_slot(escudo_id, tipo_esperado=TipoDeAtivo.ESCUDO, campo="escudo_id")

    simbolo_obj: AtivoDeMarca | _NaoInformado | None = NAO_INFORMADO
    if not isinstance(simbolo_secundario_id, _NaoInformado):
        simbolo_obj = _validar_ativo_slot(
            simbolo_secundario_id,
            tipo_esperado=TipoDeAtivo.SIMBOLO_SECUNDARIO,
            campo="simbolo_secundario_id",
        )

    icones_objs: dict[str, AtivoDeMarca | None] = {}
    if not isinstance(icones_ids, _NaoInformado):
        for slot, ativo_id in icones_ids.items():
            icones_objs[slot] = _validar_ativo_slot(
                ativo_id,
                tipo_esperado=_TIPO_ICONE_POR_SLOT[slot],
                campo=f"icones.{slot}",
            )

    with transaction.atomic():
        config = _obter_ou_criar_singleton_travado()
        config.nome_do_clube = nome
        config.cor_primaria = primaria
        config.cor_secundaria = secundaria
        config.cor_acento = acento
        config.tema_padrao = tema
        if not isinstance(escudo_obj, _NaoInformado):
            config.escudo = escudo_obj
        if not isinstance(simbolo_obj, _NaoInformado):
            config.simbolo_secundario = simbolo_obj
        for slot, ativo_obj in icones_objs.items():
            setattr(config, _CAMPO_MODELO_ICONE[slot], ativo_obj)
        config.atualizado_por_id = ator_id
        config.save()

        resultado = _montar_marca_publica(config)
        dados_auditoria: dict[str, Any] = {
            "nome_do_clube": config.nome_do_clube,
            "cor_primaria": config.cor_primaria,
            "cor_secundaria": config.cor_secundaria,
            "cor_acento": config.cor_acento,
            "tema_padrao": config.tema_padrao,
            "escudo_id": str(config.escudo_id) if config.escudo_id else None,
            "simbolo_secundario_id": (
                str(config.simbolo_secundario_id) if config.simbolo_secundario_id else None
            ),
            "icones": {slot: str(val) if val else None for slot, val in resultado.icones_ativos_ids.items()},
            "avisos_contraste": list(resultado.avisos_contraste),
        }
        auditoria.registrar(
            ator_id=ator_id,
            acao="MARCA_ATUALIZADA",
            item_tipo="marca.configuracao",
            item_id=config.id,
            dados=dados_auditoria,
        )
    return resultado


def restaurar_padrao(*, ator_id: uuid.UUID, justificativa: str = "") -> MarcaPublica:
    """Restaura cores, nome e tema neutros e desvincula ativos sem apagar histórico."""
    exigir_permissao_gerenciar(ator_id)
    just_limpa = justificativa.strip()

    with transaction.atomic():
        config = _obter_ou_criar_singleton_travado()
        config.nome_do_clube = NOME_PADRAO
        config.cor_primaria = COR_PRIMARIA_PADRAO
        config.cor_secundaria = COR_SECUNDARIA_PADRAO
        config.cor_acento = COR_ACENTO_PADRAO
        config.tema_padrao = TEMA_PADRAO
        config.escudo = None
        config.simbolo_secundario = None
        for campo in _CAMPO_MODELO_ICONE.values():
            setattr(config, campo, None)
        config.atualizado_por_id = ator_id
        config.save()

        auditoria.registrar(
            ator_id=ator_id,
            acao="MARCA_RESTAURADA",
            item_tipo="marca.configuracao",
            item_id=config.id,
            justificativa=just_limpa,
            dados={"nome_do_clube": NOME_PADRAO, "tema_padrao": TEMA_PADRAO},
        )
        return _montar_marca_publica(config)


@dataclass(frozen=True)
class Ator:
    id: uuid.UUID
    nome: str


@dataclass(frozen=True)
class RegistroDaMarca(auditoria.Registro):
    """Um registro da auditoria com quem agiu. Ação do sistema tem `ator` nulo."""

    ator: Ator | None


@dataclass(frozen=True)
class PaginaDoHistorico:
    itens: list[RegistroDaMarca]
    tem_mais: bool


LIMITE_PADRAO = 20
_ITENS_DA_MARCA = ("marca.configuracao", "marca.ativo", "marca.estilo")


def historico_da_marca(*, ator_id: uuid.UUID) -> list[RegistroDaMarca]:
    """Lista a auditoria da configuração, dos ativos enviados e dos estilos (mais novo primeiro).

    O nome é o do cadastro de agora, inclusive de conta desativada: a auditoria guarda só o ID.
    """
    exigir_permissao_gerenciar(ator_id)
    return _com_quem_fez(auditoria.historico_dos_tipos(_ITENS_DA_MARCA))


def pagina_do_historico(
    *, ator_id: uuid.UUID, antes: uuid.UUID | None = None, limite: int = LIMITE_PADRAO
) -> PaginaDoHistorico:
    """O mesmo histórico, `limite` registros por vez. `antes` é o ID do último registro já recebido."""
    exigir_permissao_gerenciar(ator_id)
    pagina = auditoria.pagina_dos_tipos(_ITENS_DA_MARCA, antes=antes, limite=limite)
    return PaginaDoHistorico(itens=_com_quem_fez(pagina.itens), tem_mais=pagina.tem_mais)


def _com_quem_fez(registros: list[auditoria.Registro]) -> list[RegistroDaMarca]:
    nomes = permissoes.nomes_de(r.ator_id for r in registros if r.ator_id is not None)
    return [
        RegistroDaMarca(
            **vars(r), ator=Ator(r.ator_id, nomes.get(r.ator_id, "")) if r.ator_id is not None else None
        )
        for r in registros
    ]
