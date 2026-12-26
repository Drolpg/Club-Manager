"""Gera o contrato OpenAPI da API em backend/openapi.yaml, ou confere que ele está atualizado (ADR-025).

`uv run poe contrato` grava; `uv run poe contrato-check`, dentro do `verify`, confere. Qualquer aviso ou erro
do gerador faz o comando falhar. O arquivo sai em UTF-8 e com fim de linha `LF`, e a conferência compara
bytes: o arquivo versionado é igual ao gerado em qualquer máquina.
"""

import tempfile
from pathlib import Path
from typing import Any

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError, CommandParser
from drf_spectacular.drainage import reset_generator_stats

DESATUALIZADO = (
    "O contrato em backend/openapi.yaml está desatualizado. Rode `uv run poe contrato` e inclua o arquivo "
    "no commit."
)


class Command(BaseCommand):
    help = "Gera o contrato OpenAPI em backend/openapi.yaml; com --conferir, só confere que está atualizado."

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument("--conferir", action="store_true", help="Só confere; não grava.")
        parser.add_argument(
            "--arquivo", default=str(Path(settings.BASE_DIR) / "openapi.yaml"), help="Onde fica o contrato."
        )

    def handle(self, *args: Any, conferir: bool, arquivo: str, **opcoes: Any) -> None:
        # As estatísticas do gerador são globais: sem zerar, um aviso de antes faria esta geração falhar.
        reset_generator_stats()
        with tempfile.TemporaryDirectory() as pasta:
            gerado = Path(pasta) / "openapi.yaml"
            call_command("spectacular", "--fail-on-warn", "--validate", "--file", str(gerado))
            conteudo = gerado.read_bytes()

        destino = Path(arquivo)
        if conferir:
            if not destino.exists() or destino.read_bytes() != conteudo:
                raise CommandError(DESATUALIZADO)
            self.stdout.write("O contrato está atualizado.")
            return
        destino.write_bytes(conteudo)
        self.stdout.write(f"Contrato gravado em {destino}.")
