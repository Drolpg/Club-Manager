"""Atalhos dos testes: um envio como o do navegador e o que ficou no disco."""

import uuid
from pathlib import Path

from django.core.files.uploadedfile import SimpleUploadedFile

from aplicativo.models import VersaoDoAplicativo
from aplicativo.services import versoes
from aplicativo.tests import apk

BASE = "/api/v1/aplicativo/"


def arquivo(codigo: int = 3, versao: str = "1.2.0") -> bytes:
    return apk.apk(base=apk.sem_assinatura(do_manifesto=apk.manifesto(codigo=codigo, versao=versao)))


def envio(dados: bytes) -> SimpleUploadedFile:
    return SimpleUploadedFile("qualquer.apk", dados, content_type="application/vnd.android.package-archive")


def publicar(
    ator_id: uuid.UUID, codigo: int = 3, versao: str = "1.2.0", novidades: str = "Melhorias."
) -> VersaoDoAplicativo:
    return versoes.publicar(ator_id=ator_id, arquivo=envio(arquivo(codigo, versao)), novidades=novidades)


def no_disco(pasta: Path) -> list[str]:
    return sorted(item.name for item in pasta.iterdir()) if pasta.exists() else []
