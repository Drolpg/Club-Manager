"""Roda de verdade os trechos de bash que decidem o que é publicado, sem AWS, sem GitHub e sem rede."""

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest
import yaml

RAIZ = Path(__file__).resolve().parents[2]
BASH = shutil.which("bash")

# No Windows, o bash do System32 é o do WSL, que não enxerga os programas nem os caminhos daqui.
pytestmark = pytest.mark.skipif(
    BASH is None or "system32" in BASH.lower() or "windowsapps" in BASH.lower(),
    reason="precisa do bash do Git",
)


def _bash(roteiro: str, ambiente: dict[str, str]) -> subprocess.CompletedProcess[str]:
    assert BASH
    # O roteiro é do próprio repositório. `-e` é como o GitHub roda cada passo.
    return subprocess.run(  # noqa: S603
        [BASH, "-e", "-c", roteiro],
        cwd=RAIZ,
        env={**os.environ, **ambiente},
        capture_output=True,
        encoding="utf-8",
        timeout=60,
        check=False,
    )


def _passo(nome: str) -> str:
    fluxo = yaml.safe_load((RAIZ / ".github/workflows/deploy.yml").read_text(encoding="utf-8"))
    passos = {passo["name"]: passo["run"] for passo in fluxo["jobs"]["preparar"]["steps"]}
    roteiro: str = passos[nome]
    return roteiro


def _programa(pasta: Path, nome: str, codigo: str) -> dict[str, str]:
    """Põe na frente do PATH um programa de mentira, escrito em Python."""
    (pasta / f"{nome}.py").write_text(codigo, encoding="utf-8")
    programa = pasta / nome
    chamada = f'exec "{Path(sys.executable).as_posix()}" "{(pasta / nome).as_posix()}.py" "$@"\n'
    programa.write_text(f"#!/usr/bin/env bash\n{chamada}", encoding="utf-8", newline="\n")
    programa.chmod(0o755)
    return {"PATH": f"{pasta}{os.pathsep}{os.environ['PATH']}"}


class Repositorio:
    """Um repositório com um commit na `main` e outro, por cima dele, só na `dev`."""

    def __init__(self, pasta: Path) -> None:
        self.pasta = pasta
        origem = pasta / "dono" / "projeto.git"
        origem.mkdir(parents=True)
        self.origem = origem
        self.git("init", "--quiet", "--initial-branch=main")
        self.git("commit", "--quiet", "--allow-empty", "-m", "na main")
        self.da_main = self.git("rev-parse", "HEAD")
        self.git("switch", "--quiet", "-c", "dev")
        self.git("commit", "--quiet", "--allow-empty", "-m", "só na dev")
        self.da_dev = self.git("rev-parse", "HEAD")

    def git(self, *argumentos: str) -> str:
        git = shutil.which("git")
        assert git
        identidade = {
            f"GIT_{papel}_{dado}": "teste" for papel in ("AUTHOR", "COMMITTER") for dado in ("NAME", "EMAIL")
        }
        saida = subprocess.run(  # noqa: S603
            [git, *argumentos],
            cwd=self.origem,
            env={**os.environ, **identidade, "GIT_CONFIG_GLOBAL": os.devnull},
            capture_output=True,
            encoding="utf-8",
            check=True,
        )
        return saida.stdout.strip()

    def escolher(self, evento: str, ref: str, sha: str, pedido: str = "") -> tuple[int, str]:
        """Roda o passo que escolhe a versão. Devolve o código de saída e o que ele entregou aos jobs."""
        saida = self.pasta / "saida.txt"
        saida.write_text("", encoding="utf-8")
        resultado = _bash(
            _passo("Escolher a versão"),
            {
                "GITHUB_EVENT_NAME": evento,
                "GITHUB_REF": ref,
                "GITHUB_SHA": sha,
                "GITHUB_SERVER_URL": self.pasta.as_posix(),
                "GITHUB_REPOSITORY": "dono/projeto",
                "GITHUB_OUTPUT": saida.as_posix(),
                "RUNNER_TEMP": self.pasta.as_posix(),
                "PEDIDO": pedido,
            },
        )
        return resultado.returncode, saida.read_text(encoding="utf-8")


@pytest.fixture
def repositorio(tmp_path: Path) -> Repositorio:
    return Repositorio(tmp_path)


def test_tag_num_commit_da_main_publica(repositorio: Repositorio) -> None:
    repositorio.git("tag", "v1.0.0", repositorio.da_main)

    codigo, saida = repositorio.escolher("push", "refs/tags/v1.0.0", repositorio.da_main)

    assert codigo == 0
    assert saida == f"sha={repositorio.da_main}\ncompilar=true\n"


def test_tag_anotada_publica_o_commit_e_nao_o_objeto_da_tag(repositorio: Repositorio) -> None:
    repositorio.git("tag", "-a", "v1.0.0", "-m", "versão", repositorio.da_main)
    objeto = repositorio.git("rev-parse", "v1.0.0")
    assert objeto != repositorio.da_main

    codigo, saida = repositorio.escolher("push", "refs/tags/v1.0.0", objeto)

    assert codigo == 0
    assert saida == f"sha={repositorio.da_main}\ncompilar=true\n"


def test_tag_fora_da_main_nao_publica(repositorio: Repositorio) -> None:
    repositorio.git("tag", "v1.0.0", repositorio.da_dev)

    codigo, saida = repositorio.escolher("push", "refs/tags/v1.0.0", repositorio.da_dev)

    assert (codigo, saida) == (1, "")


@pytest.mark.parametrize(
    "ref", ["refs/tags/v1.0", "refs/tags/v1.0.0-rc1", "refs/heads/main", "refs/heads/v1.0.0"]
)
def test_so_tag_de_versao_publica(repositorio: Repositorio, ref: str) -> None:
    assert repositorio.escolher("push", ref, repositorio.da_main) == (1, "")


def test_disparo_manual_so_volta_a_uma_versao_e_nunca_compila(repositorio: Repositorio) -> None:
    antiga = "a" * 40

    codigo, saida = repositorio.escolher("workflow_dispatch", "refs/heads/main", repositorio.da_main, antiga)

    assert codigo == 0
    assert saida == f"sha={antiga}\ncompilar=false\n"


@pytest.mark.parametrize(
    ("ref", "pedido"),
    [
        ("refs/heads/main", ""),
        ("refs/heads/main", "v1.0.0"),
        ("refs/heads/dev", "a" * 40),
        ("refs/tags/v1.0.0", "a" * 40),
    ],
)
def test_disparo_manual_recusa_o_que_nao_e_volta(repositorio: Repositorio, ref: str, pedido: str) -> None:
    assert repositorio.escolher("workflow_dispatch", ref, repositorio.da_main, pedido) == (1, "")


CERTO = [{"name": "v*", "type": "tag"}, {"name": "main", "type": "branch"}]


@pytest.mark.skipif(shutil.which("jq") is None, reason="precisa do jq, que o executor do GitHub já tem")
@pytest.mark.parametrize(
    ("aprovadores", "origens", "codigo"),
    [
        ([{"type": "User"}], CERTO, 0),
        ([], CERTO, 1),
        ([{"type": "User"}], CERTO[:1], 1),
        ([{"type": "User"}], CERTO[1:], 1),
        ([{"type": "User"}], [*CERTO, {"name": "dev", "type": "branch"}], 1),
        # Uma branch chamada "v*" não é a tag.
        ([{"type": "User"}], [CERTO[1], {"name": "v*", "type": "branch"}], 1),
    ],
)
def test_travas_do_ambiente(
    tmp_path: Path, aprovadores: list[dict[str, str]], origens: list[dict[str, str]], codigo: int
) -> None:
    ambiente = {
        "protection_rules": [{"type": "required_reviewers", "reviewers": aprovadores}],
        "deployment_branch_policy": {"custom_branch_policies": True},
    }
    respostas = json.dumps([ambiente, {"branch_policies": origens}])
    curl = f"import json, sys\nprint(json.dumps(json.loads({respostas!r})['policies' in sys.argv[-1]]))\n"

    resultado = _bash(
        _passo("Conferir as travas do ambiente"),
        {
            **_programa(tmp_path, "curl", curl),
            "TOKEN": "teste",
            "GITHUB_API_URL": "https://api.example",
            "GITHUB_REPOSITORY": "dono/projeto",
        },
    )

    assert resultado.returncode == codigo, resultado.stdout + resultado.stderr


def test_saida_do_servidor_com_caractere_fora_do_windows_nao_quebra(tmp_path: Path) -> None:
    # Como a CLI no Windows: sem a variável, escreve em cp1252 e quebra na seta.
    cli = """
import os, sys
saida = open(1, "w", encoding=os.environ.get("AWS_CLI_OUTPUT_ENCODING", "cp1252"))
if "describe-stacks" in sys.argv:
    print("i-teste", file=saida)
elif "send-command" in sys.argv:
    print("comando", file=saida)
elif "Status" in sys.argv:
    print("Success", file=saida)
else:
    print("Cópia → guardada ✔", file=saida)
"""
    roteiro = """
source infra/comum.sh
PERFIL=teste REGIAO=teste PILHA_DO_SERVIDOR=teste
sleep() { :; }
no_servidor true
"""

    resultado = _bash(roteiro, _programa(tmp_path, "aws", cli))

    assert resultado.returncode == 0, resultado.stderr
    assert "Cópia → guardada ✔" in resultado.stdout
