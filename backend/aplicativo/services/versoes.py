"""Publicar, retirar e oferecer as versões do aplicativo (RF-196 a RF-202)."""

import hashlib
import logging
import mmap
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Any

from django.conf import settings
from django.core.files.base import File
from django.core.files.storage import FileSystemStorage
from django.db import IntegrityError, transaction
from django.utils import timezone

from acesso import public as acesso
from aplicativo.domain.assinatura import Arquivo
from aplicativo.erros import erro, invalido
from aplicativo.models import MOTIVO_MAXIMO, NOVIDADES_MAXIMAS, VersaoDoAplicativo
from aplicativo.services.conferencia import conferir_apk
from auditoria import public as auditoria
from kernel.errors import BusinessError

logger = logging.getLogger(__name__)

# Em milhões de bytes, como no proxy (frontend/Caddyfile), que deixa uma sobra para os outros campos.
TAMANHO_MAXIMO = 60 * 10**6
ITEM = "aplicativo.versao"


@dataclass(frozen=True)
class Pagina:
    itens: list[VersaoDoAplicativo]
    tem_mais: bool


def nome_do_arquivo(versao: VersaoDoAplicativo) -> str:
    return f"{versao.id}.apk"


def no_servidor(versao: VersaoDoAplicativo) -> bool:
    """Falso depois de restaurar uma cópia: ela traz o registro, e não o arquivo (RN-054)."""
    return _deposito().exists(nome_do_arquivo(versao))


def atual() -> VersaoDoAplicativo | None:
    """A de maior código entre as não retiradas (RN-050). Sem o arquivo dela, nenhuma é oferecida."""
    versao = VersaoDoAplicativo.objects.filter(retirada_em__isnull=True).first()
    return versao if versao is not None and no_servidor(versao) else None


def para_baixar(versao_id: uuid.UUID) -> VersaoDoAplicativo:
    versao = atual()
    if versao is None or versao.id != versao_id:
        raise erro("NOT_FOUND")
    return versao


def listar(ator_id: uuid.UUID, *, limite: int, antes: int | None = None) -> Pagina:
    """Da mais nova para a mais antiga. `antes` é o código da última já recebida."""
    _exigir_admin(ator_id)
    consulta = VersaoDoAplicativo.objects.all()
    if antes is not None:
        consulta = consulta.filter(codigo__lt=antes)
    achadas = list(consulta[: limite + 1])
    return Pagina(itens=achadas[:limite], tem_mais=len(achadas) > limite)


def publicar(*, ator_id: uuid.UUID, arquivo: File[Any], novidades: str) -> VersaoDoAplicativo:
    """Confere o APK inteiro e só então o guarda e o oferece. Nada do que ele é vem de quem envia."""
    _exigir_admin(ator_id)
    texto = _texto(novidades, campo="novidades", maximo=NOVIDADES_MAXIMAS)
    if not settings.IMPRESSAO_DO_APLICATIVO:
        raise erro("PUBLICACAO_DO_APLICATIVO_DESLIGADA")
    if not arquivo.size:
        raise invalido("arquivo", "O arquivo enviado está vazio.")
    if arquivo.size > TAMANHO_MAXIMO:
        raise invalido("arquivo", "O arquivo passa de 60 MB.")

    with _aberto(arquivo) as dados:
        try:
            identidade = conferir_apk(
                dados, impressao=settings.IMPRESSAO_DO_APLICATIVO, endereco=settings.SITE_URL
            )
        except BusinessError as recusa:
            # O sinal de uma conta de administrador tomada: só o código, sem nada do arquivo.
            logger.warning("Publicação do aplicativo recusada", extra={"erro": recusa.code})
            raise
        nova = VersaoDoAplicativo(
            codigo=identidade.codigo,
            versao=identidade.versao,
            novidades=texto,
            tamanho=len(dados),
            sha256=hashlib.sha256(dados).hexdigest(),
            publicada_por_id=ator_id,
        )
    return _guardar(nova, arquivo)


def retirar(*, ator_id: uuid.UUID, versao_id: uuid.UUID, motivo: str) -> VersaoDoAplicativo:
    """Deixa de oferecer a versão. O arquivo e o registro ficam; a anterior volta a ser a atual."""
    texto = _texto(motivo, campo="motivo", maximo=MOTIVO_MAXIMO)
    with transaction.atomic():
        acesso.travar_admin_e_usuarios(ator_id)
        versao = VersaoDoAplicativo.objects.select_for_update().filter(pk=versao_id).first()
        if versao is None:
            raise erro("NOT_FOUND", "Versão do aplicativo não encontrada.")
        if versao.retirada_em is not None:
            raise erro("VERSAO_JA_RETIRADA")
        versao.retirada_por_id = ator_id
        versao.retirada_em = timezone.now()
        versao.motivo_da_retirada = texto
        versao.save(update_fields=["retirada_por_id", "retirada_em", "motivo_da_retirada"])
        _auditar(ator_id, "APLICATIVO_RETIRADO", versao, justificativa=texto)
    return versao


def _guardar(nova: VersaoDoAplicativo, arquivo: File[Any]) -> VersaoDoAplicativo:
    deposito = _deposito()
    gravado: str | None = None
    try:
        with transaction.atomic():
            acesso.travar_admin_e_usuarios(nova.publicada_por_id)
            # Quem espera nesta trava lê a versão gravada por quem passou na frente. Na primeira de todas não
            # há linha para travar, e quem decide é o índice único.
            VersaoDoAplicativo.objects.select_for_update().first()
            maior = VersaoDoAplicativo.objects.first()
            perdida = _a_mesma_sem_o_arquivo(nova)
            if perdida is None and maior is not None and nova.codigo <= maior.codigo:
                raise _antiga(maior)
            versao = perdida or nova
            arquivo.seek(0)
            gravado = deposito.save(nome_do_arquivo(versao), arquivo)
            if perdida is None:
                versao.save()
                _auditar(nova.publicada_por_id, "APLICATIVO_PUBLICADO", versao)
            else:
                _auditar(nova.publicada_por_id, "APLICATIVO_PUBLICADO", versao, reenvio=True)
    except IntegrityError:
        _descartar(deposito, gravado)
        raise erro("VERSAO_DO_APLICATIVO_ANTIGA") from None
    except BaseException:
        _descartar(deposito, gravado)
        raise
    return versao


def _a_mesma_sem_o_arquivo(nova: VersaoDoAplicativo) -> VersaoDoAplicativo | None:
    """A versão já registrada deste mesmo arquivo, se ele não está mais no servidor (RN-054)."""
    registrada = VersaoDoAplicativo.objects.filter(
        codigo=nova.codigo, sha256=nova.sha256, retirada_em__isnull=True
    ).first()
    return registrada if registrada is not None and not no_servidor(registrada) else None


def _descartar(deposito: FileSystemStorage, gravado: str | None) -> None:
    if gravado is not None:
        deposito.delete(gravado)


def _antiga(maior: VersaoDoAplicativo) -> BusinessError:
    return erro(
        "VERSAO_DO_APLICATIVO_ANTIGA",
        f"Já existe a versão {maior.versao}, código {maior.codigo}. Gere o arquivo com um código maior.",
    )


def _auditar(
    ator_id: uuid.UUID, acao: str, versao: VersaoDoAplicativo, *, justificativa: str = "", **mais: bool
) -> None:
    auditoria.registrar(
        ator_id=ator_id,
        acao=acao,
        item_tipo=ITEM,
        item_id=versao.id,
        justificativa=justificativa,
        dados={
            "versao": versao.versao,
            "codigo": versao.codigo,
            "tamanho": versao.tamanho,
            "sha256": versao.sha256,
            **mais,
        },
    )


def _exigir_admin(ator_id: uuid.UUID) -> None:
    """Antes do trabalho pesado. Quem grava confere de novo, com a trava."""
    ator = acesso.usuario_por_id(ator_id)
    if ator is None or not (ator.ativo and ator.admin):
        raise erro("PERMISSION_DENIED")


def _texto(texto: str, *, campo: str, maximo: int) -> str:
    limpo = texto.strip()
    if not limpo:
        raise invalido(campo, "Preencha este campo.")
    if len(limpo) > maximo:
        raise invalido(campo, f"Use no máximo {maximo} caracteres.")
    return limpo


@contextmanager
def _aberto(arquivo: File[Any]) -> Iterator[Arquivo]:
    """O envio grande está num temporário, e é mapeado: não vai inteiro para a memória (RNF-33)."""
    if not hasattr(arquivo, "temporary_file_path"):
        arquivo.seek(0)
        yield arquivo.read()
        return
    arquivo.flush()
    with mmap.mmap(arquivo.fileno(), 0, access=mmap.ACCESS_READ) as mapa:
        yield mapa


def _deposito() -> FileSystemStorage:
    # O proxy, que entrega o arquivo, é outro contêiner: precisa poder ler.
    return FileSystemStorage(location=settings.APLICATIVO_ROOT, file_permissions_mode=0o644)
