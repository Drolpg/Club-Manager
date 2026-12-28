"""O comando que confere um APK da máquina, sem publicar e sem o banco."""

from io import StringIO
from pathlib import Path
from typing import Any

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from aplicativo.tests import apk
from aplicativo.tests.apoio import arquivo


def _conferir(caminho: Path, **opcoes: str) -> str:
    saida = StringIO()
    call_command("conferir_apk", str(caminho), stdout=saida, **opcoes)
    return saida.getvalue()


def test_mostra_o_que_leu_do_arquivo(tmp_path: Path) -> None:
    caminho = tmp_path / "app.apk"
    caminho.write_bytes(arquivo(codigo=7, versao="2.0.0"))

    saida = _conferir(caminho)

    assert "Versão 2.0.0, código 7" in saida


def test_aceita_a_impressao_como_o_android_a_mostra(tmp_path: Path, settings: Any) -> None:
    settings.IMPRESSAO_DO_APLICATIVO = ""
    caminho = tmp_path / "app.apk"
    caminho.write_bytes(arquivo())
    impressao = apk.chave().impressao.upper()
    com_dois_pontos = ":".join(impressao[i : i + 2] for i in range(0, 64, 2))

    assert "código 3" in _conferir(caminho, impressao=com_dois_pontos, endereco=apk.ENDERECO)


def test_recusa_dizendo_o_motivo(tmp_path: Path) -> None:
    caminho = tmp_path / "app.apk"
    caminho.write_bytes(apk.apk(apk.chave("outra")))

    with pytest.raises(CommandError, match="assinatura"):
        _conferir(caminho)
    with pytest.raises(CommandError, match="impressão"):
        _conferir(caminho, impressao="abc")
    with pytest.raises(CommandError, match="Não foi possível abrir"):
        _conferir(tmp_path / "nenhum.apk")
