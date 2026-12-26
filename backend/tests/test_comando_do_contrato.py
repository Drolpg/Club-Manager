"""O comando que gera e confere o contrato versionado em backend/openapi.yaml (CA-01 a CA-04)."""

import os
import subprocess
import sys
from pathlib import Path

import pytest
from django.conf import settings
from django.core.management import call_command
from django.core.management.base import CommandError
from drf_spectacular.drainage import warn
from drf_spectacular.generators import SchemaGenerator

VERSIONADO = Path(settings.BASE_DIR) / "openapi.yaml"
DESATUALIZADO = "está desatualizado"


def _gerar(destino: Path) -> bytes:
    call_command("contrato", arquivo=str(destino))
    return destino.read_bytes()


def test_o_comando_grava_o_contrato_no_arquivo_pedido(tmp_path: Path) -> None:
    conteudo = _gerar(tmp_path / "openapi.yaml")

    assert conteudo.startswith(b"openapi: 3.1.0")
    assert b"/api/v1/acesso/app/sessao/" in conteudo


def test_ca01_o_contrato_versionado_e_igual_ao_gerado_sem_cr_e_em_utf8(tmp_path: Path) -> None:
    versionado = VERSIONADO.read_bytes()

    assert b"\r" not in versionado
    versionado.decode("utf-8")
    assert versionado == _gerar(tmp_path / "openapi.yaml")


def test_ca02_a_geracao_e_igual_em_processos_com_sementes_de_hash_diferentes(tmp_path: Path) -> None:
    arquivos = []
    for semente in ("0", "1"):
        destino = tmp_path / f"openapi-{semente}.yaml"
        # Argumentos fixos: o Python deste ambiente, o manage.py e um caminho temporário do próprio teste.
        subprocess.run(  # noqa: S603
            [
                sys.executable,
                "manage.py",
                "contrato",
                "--arquivo",
                str(destino),
                "--settings=config.settings_test",
            ],
            cwd=settings.BASE_DIR,
            env={**os.environ, "PYTHONHASHSEED": semente},
            check=True,
            capture_output=True,
        )
        arquivos.append(destino.read_bytes())

    assert arquivos[0] == arquivos[1]


def test_ca03_conferir_passa_com_o_arquivo_igual(tmp_path: Path) -> None:
    destino = tmp_path / "openapi.yaml"
    _gerar(destino)

    call_command("contrato", conferir=True, arquivo=str(destino))


@pytest.mark.parametrize("estrago", ["alterado", "crlf", "ausente"])
def test_ca03_conferir_falha_com_o_arquivo_diferente_e_diz_o_que_fazer(tmp_path: Path, estrago: str) -> None:
    destino = tmp_path / "openapi.yaml"
    conteudo = _gerar(destino)
    if estrago == "alterado":
        destino.write_bytes(conteudo.replace(b"Club Manager API", b"Outra API", 1))
    elif estrago == "crlf":
        destino.write_bytes(conteudo.replace(b"\n", b"\r\n"))
    else:
        destino.unlink()

    with pytest.raises(CommandError, match=DESATUALIZADO) as erro:
        call_command("contrato", conferir=True, arquivo=str(destino))

    assert "uv run poe contrato" in str(erro.value)


def test_ca04_um_aviso_do_gerador_faz_o_comando_falhar(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    original = SchemaGenerator.get_schema

    def com_aviso(self: SchemaGenerator, *args: object, **kwargs: object) -> object:
        resultado = original(self, *args, **kwargs)  # type: ignore[no-untyped-call]
        warn("aviso de teste do gerador")
        return resultado

    monkeypatch.setattr(SchemaGenerator, "get_schema", com_aviso)

    # A mensagem é a do drf-spectacular ao recusar os avisos (`--fail-on-warn`).
    with pytest.raises(CommandError, match="due to warnings"):
        call_command("contrato", arquivo=str(tmp_path / "openapi.yaml"))
