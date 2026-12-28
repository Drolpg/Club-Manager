"""O servidor de teste: uma pasta vazia para os arquivos e a impressão digital da chave de teste."""

from pathlib import Path
from typing import Any

import pytest

from aplicativo.tests import apk


@pytest.fixture(autouse=True)
def pasta(settings: Any, tmp_path: Path) -> Path:
    settings.APLICATIVO_ROOT = tmp_path / "versoes"
    settings.IMPRESSAO_DO_APLICATIVO = apk.chave().impressao
    return tmp_path / "versoes"
