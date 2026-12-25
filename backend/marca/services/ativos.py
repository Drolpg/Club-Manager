"""Validação binária/Pillow, gravação opaca em storage e entrega segura de ativos de marca."""

import hashlib
import uuid
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from typing import Any

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction
from PIL import Image, UnidentifiedImageError

from auditoria import public as auditoria
from kernel.errors import BusinessError
from marca.apps import PERM_GERENCIAR_MARCA
from marca.domain.ativos import (
    EXT_PARA_MIME,
    MAX_PIXELS_DECODIFICACAO,
    TipoDeAtivo,
    detectar_mime_marca,
    extensao_para_mime,
    limite_para_tipo,
    sanitizar_nome_arquivo,
    validar_dimensoes,
)
from marca.models import AtivoDeMarca, ConfiguracaoDeMarca
from permissoes import public as permissoes

_MIME_PARA_FORMATO_PILLOW = {
    "image/png": "PNG",
    "image/webp": "WEBP",
}


@dataclass(frozen=True)
class ImagemValidada:
    """Resultado da validação binária e de decodificação de uma imagem de marca."""

    conteudo: bytes
    mime: str
    extensao: str
    nome_sanitizado: str
    largura: int
    altura: int
    sha256: str


def _erro_arquivo(mensagem: str) -> BusinessError:
    return BusinessError(
        "VALIDATION_ERROR",
        "Os dados enviados são inválidos.",
        status=400,
        details={"arquivo": [mensagem]},
    )


def exigir_permissao_gerenciar(ator_id: uuid.UUID | None) -> None:
    """Confere `marca.gerenciar` no serviço quando há ator humano."""
    if ator_id is None:
        return
    if not permissoes.pode(ator_id, PERM_GERENCIAR_MARCA):
        raise BusinessError(
            "PERMISSION_DENIED",
            "Você não tem permissão para gerenciar a marca do clube.",
            status=403,
        )


def _conferir_declaracao(nome_original: str | None, content_type: str | None, mime_real: str) -> None:
    ct = (content_type or "").split(";", 1)[0].strip().lower()
    if ct and ct != "application/octet-stream" and ct != mime_real:
        raise _erro_arquivo("O tipo declarado do arquivo não corresponde ao conteúdo enviado.")
    if nome_original:
        ext = Path(nome_original).suffix.lower()
        if ext and EXT_PARA_MIME.get(ext) != mime_real:
            raise _erro_arquivo("A extensão do arquivo não é permitida ou não bate com o conteúdo.")


def validar_imagem_em_memoria(
    conteudo: bytes,
    *,
    tipo: TipoDeAtivo,
    nome_original: str | None = None,
    content_type: str | None = None,
) -> ImagemValidada:
    """Valida tamanho, magic bytes, extensão/MIME, integridade Pillow e dimensões."""
    limite = limite_para_tipo(tipo)
    if not conteudo:
        raise _erro_arquivo("O arquivo enviado está vazio.")
    if len(conteudo) > limite.max_bytes:
        limite_kb = limite.max_bytes // 1024
        raise _erro_arquivo(f"O arquivo excede o limite de {limite_kb} KB para {tipo.value}.")

    mime_real = detectar_mime_marca(conteudo)
    if mime_real is None:
        raise _erro_arquivo("Formato não permitido. Envie apenas PNG ou WebP válidos.")

    _conferir_declaracao(nome_original, content_type, mime_real)

    # Acima do dobro, o Pillow recusa sozinho; entre um e outro, só avisa. A conta é feita aqui, sem mudar o
    # filtro de avisos, que é do processo inteiro e mudaria para os outros pedidos em andamento.
    Image.MAX_IMAGE_PIXELS = MAX_PIXELS_DECODIFICACAO
    try:
        with Image.open(BytesIO(conteudo)) as img:
            formato = img.format
            largura, altura = img.size
            if largura * altura > MAX_PIXELS_DECODIFICACAO:
                raise ValueError("Imagem grande demais para abrir.")
            img.verify()
    except (
        Image.DecompressionBombError,
        UnidentifiedImageError,
        OSError,
        ValueError,
    ) as erro:
        raise _erro_arquivo("A imagem enviada está corrompida ou ultrapassa os limites seguros.") from erro

    if formato != _MIME_PARA_FORMATO_PILLOW[mime_real]:
        raise _erro_arquivo("O conteúdo decodificado da imagem não corresponde ao formato esperado.")

    try:
        validar_dimensoes(largura, altura, tipo)
    except ValueError as erro:
        raise _erro_arquivo(str(erro)) from erro

    ext = extensao_para_mime(mime_real)
    nome_sanitizado = sanitizar_nome_arquivo(nome_original, ext)
    digest = hashlib.sha256(conteudo).hexdigest()
    return ImagemValidada(
        conteudo=conteudo,
        mime=mime_real,
        extensao=ext,
        nome_sanitizado=nome_sanitizado,
        largura=largura,
        altura=altura,
        sha256=digest,
    )


def _ler_arquivo_limitado(arquivo: Any, *, max_bytes: int) -> bytes:
    if arquivo is None or not hasattr(arquivo, "read"):
        raise _erro_arquivo("Envie um arquivo PNG ou WebP válido.")
    tamanho_declarado = getattr(arquivo, "size", None)
    if isinstance(tamanho_declarado, int) and tamanho_declarado > max_bytes:
        limite_kb = max_bytes // 1024
        raise _erro_arquivo(f"O arquivo excede o limite de {limite_kb} KB.")
    if hasattr(arquivo, "seek"):
        arquivo.seek(0)
    dados = arquivo.read(max_bytes + 1)
    if not isinstance(dados, bytes):
        raise _erro_arquivo("Conteúdo de arquivo inválido.")
    return dados


def salvar_imagem_validada(
    validada: ImagemValidada, *, tipo: TipoDeAtivo, ator_id: uuid.UUID | None
) -> AtivoDeMarca:
    """Grava imagem já validada no storage opaco e registra `AtivoDeMarca` + auditoria."""
    chave = f"marca/{uuid.uuid7()}.{validada.extensao}"
    chave_salva = default_storage.save(chave, ContentFile(validada.conteudo))

    with transaction.atomic():
        ativo = AtivoDeMarca.objects.create(
            tipo=tipo.value,
            chave=chave_salva,
            nome_original=validada.nome_sanitizado,
            mime=validada.mime,
            tamanho=len(validada.conteudo),
            largura=validada.largura,
            altura=validada.altura,
            sha256=validada.sha256,
            criado_por_id=ator_id,
        )
        auditoria.registrar(
            ator_id=ator_id,
            acao="ATIVO_DE_MARCA_ENVIADO",
            item_tipo="marca.ativo",
            item_id=ativo.id,
            dados={
                "tipo": tipo.value,
                "mime": validada.mime,
                "tamanho": len(validada.conteudo),
                "largura": validada.largura,
                "altura": validada.altura,
            },
        )
    return ativo


def validar_e_salvar_ativo(arquivo: Any, *, tipo: TipoDeAtivo, ator_id: uuid.UUID | None) -> AtivoDeMarca:
    """Valida permissão, assinatura binária, Pillow e persiste ativo imutável."""
    exigir_permissao_gerenciar(ator_id)
    limite = limite_para_tipo(tipo)
    conteudo = _ler_arquivo_limitado(arquivo, max_bytes=limite.max_bytes)
    validada = validar_imagem_em_memoria(
        conteudo,
        tipo=tipo,
        nome_original=getattr(arquivo, "name", None),
        content_type=getattr(arquivo, "content_type", None),
    )
    return salvar_imagem_validada(validada, tipo=tipo, ator_id=ator_id)


def carregar_ativo_para_entrega(ativo_id: uuid.UUID) -> tuple[AtivoDeMarca, bytes]:
    """Entrega o ativo somente se estiver vinculado na configuração vigente."""
    config = ConfiguracaoDeMarca.objects.select_related(
        "escudo",
        "simbolo_secundario",
        "icone_inicio",
        "icone_aprovacoes",
        "icone_financeiro",
        "icone_eventos",
        "icone_comunicacao",
        "icone_relatorios",
    ).first()
    if config is None:
        raise BusinessError("NOT_FOUND", "Ativo de marca não encontrado.", status=404)

    vinculados = [
        config.escudo,
        config.simbolo_secundario,
        config.icone_inicio,
        config.icone_aprovacoes,
        config.icone_financeiro,
        config.icone_eventos,
        config.icone_comunicacao,
        config.icone_relatorios,
    ]
    ativo = next((item for item in vinculados if item is not None and item.id == ativo_id), None)
    if ativo is None or not default_storage.exists(ativo.chave):
        raise BusinessError("NOT_FOUND", "Ativo de marca não encontrado.", status=404)

    with default_storage.open(ativo.chave, "rb") as stream:
        dados = stream.read()
    return ativo, dados
