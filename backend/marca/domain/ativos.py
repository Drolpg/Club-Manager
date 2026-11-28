"""Tipos, slots, limites e detecção binária pura de ativos de marca (PNG/WebP)."""

import os
import re
from dataclasses import dataclass
from enum import StrEnum

MAX_PIXELS_DECODIFICACAO = 16_777_216
SLOTS_DE_ICONE = (
    "inicio",
    "aprovacoes",
    "financeiro",
    "eventos",
    "comunicacao",
    "relatorios",
)
MIMES_PERMITIDOS = frozenset({"image/png", "image/webp"})
MIME_PARA_EXT = {"image/png": "png", "image/webp": "webp"}
EXT_PARA_MIME = {".png": "image/png", ".webp": "image/webp"}


class TipoDeAtivo(StrEnum):
    """Slots fixos e fechados aceitos para ativos visuais do clube."""

    ESCUDO = "ESCUDO"
    SIMBOLO_SECUNDARIO = "SIMBOLO_SECUNDARIO"
    ICONE_INICIO = "ICONE_INICIO"
    ICONE_APROVACOES = "ICONE_APROVACOES"
    ICONE_FINANCEIRO = "ICONE_FINANCEIRO"
    ICONE_EVENTOS = "ICONE_EVENTOS"
    ICONE_COMUNICACAO = "ICONE_COMUNICACAO"
    ICONE_RELATORIOS = "ICONE_RELATORIOS"


SLOT_PARA_TIPO: dict[str, TipoDeAtivo] = {
    "inicio": TipoDeAtivo.ICONE_INICIO,
    "aprovacoes": TipoDeAtivo.ICONE_APROVACOES,
    "financeiro": TipoDeAtivo.ICONE_FINANCEIRO,
    "eventos": TipoDeAtivo.ICONE_EVENTOS,
    "comunicacao": TipoDeAtivo.ICONE_COMUNICACAO,
    "relatorios": TipoDeAtivo.ICONE_RELATORIOS,
}
TIPO_PARA_SLOT: dict[TipoDeAtivo, str] = {tipo: slot for slot, tipo in SLOT_PARA_TIPO.items()}


@dataclass(frozen=True)
class LimiteDeAtivo:
    """Limites de tamanho em bytes e dimensão máxima por lado."""

    max_bytes: int
    max_lado: int


_LIMITE_IDENTIDADE = LimiteDeAtivo(max_bytes=2 * 1024 * 1024, max_lado=2048)
_LIMITE_ICONE = LimiteDeAtivo(max_bytes=512 * 1024, max_lado=512)


def limite_para_tipo(tipo: TipoDeAtivo) -> LimiteDeAtivo:
    """Retorna os limites de arquivo e dimensão para o `tipo` de ativo."""
    if tipo in (TipoDeAtivo.ESCUDO, TipoDeAtivo.SIMBOLO_SECUNDARIO):
        return _LIMITE_IDENTIDADE
    return _LIMITE_ICONE


def validar_tipo_de_ativo(valor: str) -> TipoDeAtivo:
    """Converte string no enum `TipoDeAtivo` ou levanta `ValueError`."""
    try:
        return TipoDeAtivo(valor)
    except ValueError as erro:
        raise ValueError(f"Tipo de ativo inválido: {valor!r}.") from erro


def detectar_mime_marca(dados: bytes) -> str | None:
    """Identifica apenas PNG e WebP por assinatura binária (magic bytes)."""
    if dados.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(dados) >= 12 and dados[:4] == b"RIFF" and dados[8:12] == b"WEBP":
        return "image/webp"
    return None


def extensao_para_mime(mime: str) -> str:
    """Devolve extensão canônica sem ponto para MIME permitido."""
    ext = MIME_PARA_EXT.get(mime)
    if ext is None:
        raise ValueError(f"MIME não permitido: {mime!r}.")
    return ext


def validar_dimensoes(largura: int, altura: int, tipo: TipoDeAtivo) -> None:
    """Valida dimensões mínimas e máximas da imagem conforme o tipo de ativo."""
    limite = limite_para_tipo(tipo)
    if largura < 1 or altura < 1:
        raise ValueError("As dimensões da imagem devem ser maiores que zero.")
    if largura > limite.max_lado or altura > limite.max_lado:
        raise ValueError(f"A imagem excede a dimensão máxima de {limite.max_lado}x{limite.max_lado} px.")


def sanitizar_nome_arquivo(nome_original: str | None, ext_padrao: str) -> str:
    """Remove caminho e caracteres inseguros do nome original enviado."""
    bruto = (nome_original or "").replace("\\", "/")
    base = os.path.basename(bruto).strip()
    limpo = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    limpo = re.sub(r"_+", "_", limpo).strip("._")
    if not limpo:
        return f"ativo.{ext_padrao}"
    return limpo[:150]
