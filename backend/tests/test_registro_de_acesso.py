"""O registro de acesso da API, com o gunicorn de verdade: nenhum link, busca ou dado de pessoa (RNF-13)."""

import json
import os
import re
import shlex
import socket
import subprocess
import sys
import time
from base64 import b64encode
from collections.abc import Iterator
from contextlib import contextmanager
from http.client import HTTPConnection
from pathlib import Path

import pytest
import yaml

BACKEND = Path(__file__).resolve().parents[1]
RAIZ = BACKEND.parent
LINK = "token-que-ainda-vale"
BUSCA = "bia%40exemplo.com"
PESSOA = "bia@exemplo.com"
NAVEGADOR = "NavegadorDaBia/1.0"
IP = "203.0.113.7"


def _do_dockerfile() -> list[str]:
    linhas = (BACKEND / "Dockerfile").read_text(encoding="utf-8").splitlines()
    comando: list[str] = json.loads(next(linha for linha in linhas if linha.startswith("CMD "))[4:])
    return comando


def _do_compose() -> list[str]:
    servicos = yaml.safe_load((RAIZ / "compose.yaml").read_text(encoding="utf-8"))["services"]
    comando: str = servicos["api"]["command"][-1]
    return shlex.split(comando.split("&&")[1])


def _esperar(porta: int, processo: subprocess.Popen[bytes], saida: Path) -> None:
    limite = time.monotonic() + 60
    while time.monotonic() < limite:
        assert processo.poll() is None, saida.read_text(encoding="utf-8", errors="replace")
        try:
            socket.create_connection(("127.0.0.1", porta), timeout=1).close()
        except OSError:
            time.sleep(0.1)
        else:
            return
    raise AssertionError("o gunicorn não abriu a porta")


@contextmanager
def _no_ar(comando: list[str], saida: Path) -> Iterator[int]:
    """Sobe com os argumentos de produção, trocando só o endereço e a quantidade de processos."""
    programa, *argumentos = comando
    assert programa == "gunicorn"
    como = ["-m", "gunicorn"] if os.name == "posix" else [str(BACKEND / "tests/gunicorn_no_windows.py")]
    with socket.create_server(("127.0.0.1", 0)) as livre:
        porta = int(livre.getsockname()[1])
    # Repetido, o `--bind` abriria os dois endereços.
    argumentos[argumentos.index("--bind") + 1] = f"127.0.0.1:{porta}"
    argumentos[argumentos.index("--workers") + 1] = "1"
    ambiente = {
        **os.environ,
        "DJANGO_SETTINGS_MODULE": "config.settings",
        "DJANGO_ALLOWED_HOSTS": "127.0.0.1",
        "PYTHONPATH": str(BACKEND),
        "PYTHONUTF8": "1",
    }
    with saida.open("wb") as arquivo:
        processo = subprocess.Popen(  # noqa: S603
            [sys.executable, *como, *argumentos],
            cwd=BACKEND,
            env=ambiente,
            stdout=arquivo,
            stderr=subprocess.STDOUT,
        )
        try:
            _esperar(porta, processo, saida)
            yield porta
        finally:
            processo.terminate()
            processo.wait(timeout=30)


def _pedir(porta: int, caminho: str) -> int:
    """Como o navegador que está na página do link, passando pelo proxy. Sem sessão, não chega ao banco."""
    credencial = b64encode(f"{PESSOA}:senha".encode()).decode()
    cabecalhos = {
        "Referer": f"https://clube.exemplo/confirmar-email/{LINK}",
        "User-Agent": NAVEGADOR,
        "X-Forwarded-For": IP,
        "Authorization": f"Basic {credencial}",
    }
    conexao = HTTPConnection("127.0.0.1", porta, timeout=30)
    try:
        conexao.request("GET", caminho, headers=cabecalhos)
        resposta = conexao.getresponse()
        resposta.read()
        return resposta.status
    finally:
        conexao.close()


@pytest.mark.parametrize("comando", [_do_dockerfile(), _do_compose()], ids=["Dockerfile", "compose.yaml"])
def test_o_registro_nao_leva_link_busca_nem_quem_pediu(comando: list[str], tmp_path: Path) -> None:
    saida = tmp_path / "saida.txt"

    with _no_ar(comando, saida) as porta:
        assert _pedir(porta, f"/api/v1/acesso/usuarios/?busca={BUSCA}") == 401
        assert _pedir(porta, f"/api/v1/nao-existe/?busca={BUSCA}") == 404

    escrito = saida.read_text(encoding="utf-8", errors="replace")
    # A data e o tamanho mudam a cada vez; o resto é o que serve para operar.
    acessos = [
        re.sub(r"\[[^]]+\]", "[data]", re.sub(r' \d+ "-" ', ' 0 "-" ', linha))
        for linha in escrito.splitlines()
        if "HTTP/1.1" in linha
    ]
    assert acessos == [
        '- - - [data] "GET /api/v1/acesso/usuarios/ HTTP/1.1" 401 0 "-" "-"',
        '- - - [data] "GET /api/v1/nao-existe/ HTTP/1.1" 404 0 "-" "-"',
    ]
    for proibido in (LINK, "confirmar-email", "busca", BUSCA, PESSOA, NAVEGADOR, IP):
        assert proibido not in escrito


def test_o_registro_de_acesso_e_configurado_num_lugar_so() -> None:
    """Um argumento na linha de comando valeria por cima do `gunicorn.conf.py`."""
    producao = (RAIZ / "compose.prod.yaml").read_text(encoding="utf-8")

    assert "gunicorn" not in producao
    for comando in (_do_dockerfile(), _do_compose()):
        assert [argumento for argumento in comando if "log" in argumento] == []
