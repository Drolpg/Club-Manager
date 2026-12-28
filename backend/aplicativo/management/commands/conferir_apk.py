"""Confere um APK da máquina do mesmo jeito que a publicação, sem publicar e sem abrir o banco."""

import mmap
from pathlib import Path
from typing import Any

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError, CommandParser

from aplicativo.domain.impressao import normalizar
from aplicativo.services.conferencia import conferir_apk
from kernel.errors import BusinessError


class Command(BaseCommand):
    help = "Confere a assinatura, o pacote e o endereço de um APK local, sem publicar."
    requires_system_checks = ()

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument("arquivo", type=Path)
        parser.add_argument("--impressao", help="SHA-256 do certificado. Sem ela, vale a do servidor.")
        parser.add_argument("--endereco", help="Endereço do site embutido no app. Sem ele, vale SITE_URL.")

    def handle(self, *args: Any, **options: Any) -> None:
        try:
            impressao = normalizar(options["impressao"] or settings.IMPRESSAO_DO_APLICATIVO)
        except ValueError as erro:
            raise CommandError(str(erro)) from None
        if not impressao:
            raise CommandError("Informe --impressao: o servidor não tem a impressão digital da chave.")
        endereco = (options["endereco"] or settings.SITE_URL).rstrip("/")
        try:
            with (
                open(options["arquivo"], "rb") as arquivo,
                mmap.mmap(arquivo.fileno(), 0, access=mmap.ACCESS_READ) as dados,
            ):
                lida = conferir_apk(dados, impressao=impressao, endereco=endereco)
        except (OSError, ValueError) as erro:
            raise CommandError(f"Não foi possível abrir o arquivo: {erro}") from None
        except BusinessError as erro:
            raise CommandError(erro.message) from None
        self.stdout.write(self.style.SUCCESS(f"Confere. Versão {lida.versao}, código {lida.codigo}."))
