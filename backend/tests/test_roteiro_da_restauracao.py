"""Restaurar uma cópia com o roteiro de verdade, sem contêiner: só `docker`, `aws` e afins são de mentira.

Prova a ordem e as recusas: ninguém anonimizado volta, e qualquer falha deixa no ar o banco que estava.
O caminho inteiro, com o PostgreSQL e a imagem da API, é do `infra/testes/restauracao.sh`, que o GitHub roda.
"""

import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tarfile
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from unittest import mock

import pytest
from django.core.management import call_command
from django.db import connection

from acesso.models import Situacao
from tests import apoio
from tests.apoio import Usuario

RAIZ = Path(__file__).resolve().parents[2]
BASH = shutil.which("bash")

# No Windows, o bash do System32 é o do WSL, que não enxerga os programas nem os caminhos daqui.
precisa_do_bash = pytest.mark.skipif(
    BASH is None or "system32" in BASH.lower() or "windowsapps" in BASH.lower(),
    reason="precisa do bash do Git",
)

NO_AR = "a" * 40
DA_COPIA = "b" * 40
COPIA = "20260301T030000Z"
MAIS_NOVA = "20260309T030000Z"
INCOMPLETA = "20260310T030000Z"
BIA = "019a0000-0000-7000-8000-000000000001|2026-03-05T12:30:15.123456+00:00"
CAIO = "019a0000-0000-7000-8000-000000000002|2026-03-06T08:00:00.000000+00:00"

_DOCKER = """
import json, os, re, sys
from pathlib import Path

pasta = Path(__file__).parent
estado = json.loads((pasta / "estado.json").read_text(encoding="utf-8"))
args = sys.argv[1:]
versao = Path(args[args.index("--project-directory") + 1]).name[0]
resto = args[max(i for i, a in enumerate(args) if a == "-f") + 2:]


def anotar(texto):
    with (pasta / "feito.txt").open("a", encoding="utf-8") as arquivo:
        arquivo.write(f"{versao} {texto}\\n")


def fim(codigo=0):
    (pasta / "estado.json").write_text(json.dumps(estado), encoding="utf-8")
    sys.exit(codigo)


def escrever(texto):
    sys.stdout.buffer.write(texto.encode("utf-8"))


def sql(comando):
    bancos = estado["bancos"]
    if "information_schema.columns" in comando:
        if estado["falha"] == "sql":
            fim(1)
        escrever(f"{int(estado['tem_a_coluna'])}\\n")
    elif "anonimizado_em is not null" in comando:
        lista = estado["no_ar"].pop(0) if len(estado["no_ar"]) > 1 else estado["no_ar"][0]
        escrever("".join(f"{linha}\\n" for linha in lista))
    elif "current_database" in comando:
        escrever("clubmanager\\n")
    elif "query_to_xml" in comando:
        escrever("acesso_usuario|3\\n")
    elif achado := re.search(r"create database (\\w+)", comando):
        bancos.append(achado[1])
    elif achado := re.search(r"drop database if exists (\\w+)", comando):
        bancos.remove(achado[1])
    elif "rename to" in comando:
        anotar("trocou os bancos")
        for antes, depois in re.findall(r"alter database (\\w+) rename to (\\w+)", comando):
            bancos[bancos.index(antes)] = depois


if resto[0] in ("up", "stop", "start", "pull"):
    anotar(" ".join(a for a in resto if not a.startswith("--") and not a.isdigit() and a != "-d"))
elif resto[0] == "exec":
    if "pg_restore" in " ".join(resto) or "cat" in resto:
        sys.stdin.buffer.read()
        if "cat" in resto:
            escrever("acesso_usuario|3\\n")
    elif len(resto) > 6:
        sql(resto[-1])
    else:
        sys.stdin.buffer.read()
        escrever("dump")
elif resto[0] == "run":
    comando = resto[resto.index("api") + 1:]
    if comando[0] == "tar":
        if "-xzf" in comando:
            sys.stdin.buffer.read()
            anotar("extraiu os anexos")
        else:
            escrever("anexos")
        fim()
    comando = comando[2:]
    anotar(f"{' '.join(comando)} em {re.sub('[0-9]+', '#', os.environ.get('POSTGRES_DB', 'do sistema'))}")
    if comando[0] == "reaplicar_anonimizacoes":
        (pasta / "lista.txt").write_bytes(sys.stdin.buffer.read())
        escrever("Anonimizadas de novo: 1.\\n")
    if estado["falha"] == comando[0]:
        print("Bia Souza, bia@exemplo.com", file=sys.stderr)
        fim(1)
fim()
"""

_AWS = """
import fnmatch, json, shutil, sys
from pathlib import Path

pasta = Path(__file__).parent
falha = json.loads((pasta / "estado.json").read_text(encoding="utf-8"))["falha"]
args = sys.argv[1:]


def local(caminho):
    return pasta / "s3" / caminho.removeprefix("s3://") if caminho.startswith("s3://") else Path(caminho)


if args[:2] == ["ssm", "get-parameters"]:
    nomes = {"endereco": "teste.invalid", "bucket": "copias"}
    print(json.dumps({"Parameters": [
        {"Name": f"/teste/config/{nome}", "Value": valor} for nome, valor in nomes.items()]}))
elif args[:2] == ["s3", "cp"]:
    de, para = args[-2:]
    if falha == "s3 cp" and "--include" in args:
        sys.exit(1)
    if "--recursive" in args:
        # Como na AWS, vale o último filtro que combina.
        filtros = [(args[i], args[i + 1]) for i in range(len(args)) if args[i] in ("--include", "--exclude")]
        for arquivo in [a for a in local(de).rglob("*") if a.is_file()]:
            nome = arquivo.relative_to(local(de)).as_posix()
            vale = [opcao == "--include" for opcao, filtro in filtros if fnmatch.fnmatch(nome, filtro)]
            if not vale or vale[-1]:
                (local(para) / nome).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(arquivo, local(para) / nome)
    else:
        local(para).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(local(de), local(para))
        with (pasta / "enviados.txt").open("a", encoding="utf-8") as arquivo:
            arquivo.write(f"{Path(para).name}\\n")
else:
    sys.exit(f"Comando inesperado: {args}")
"""

_JQ = """
import json, sys
texto = sys.stdin.buffer.read().decode()
if "-s" in sys.argv:
    # Junta as respostas da AWS, que vêm uma depois da outra, com um parâmetro de cada nome.
    juntos = {}
    while texto := texto.strip():
        dados, fim = json.JSONDecoder().raw_decode(texto)
        texto = texto[fim:]
        juntos.update((p["Name"], p) for p in dados["Parameters"])
    print(json.dumps({"Parameters": list(juntos.values())}))
    sys.exit()
nome = sys.argv[sys.argv.index("--arg") + 2]
dados = json.loads(texto)
valores = [p["Value"] + "\\n" for p in dados["Parameters"] if p["Name"] == nome]
sys.stdout.buffer.write("".join(valores).encode())
"""


def _no_bash(caminho: Path) -> str:
    """O caminho como o bash o escreve: com "C:", o tar procuraria outra máquina."""
    texto = caminho.as_posix()
    return f"/{texto[0].lower()}{texto[2:]}" if texto[1:2] == ":" else texto


class Servidor:
    """O servidor de mentira: os roteiros de verdade, com os caminhos fixos trocados pelos daqui."""

    def __init__(self, pasta: Path) -> None:
        self.pasta = pasta
        self.raiz = pasta / "raiz"
        self.roteiros = pasta / "roteiros"
        self.estado: dict[str, Any] = {
            "bancos": ["postgres", "clubmanager"],
            "tem_a_coluna": True,
            # O que o banco no ar responde em cada leitura; a última se repete.
            "no_ar": [[]],
            "falha": "",
        }
        for versao in (NO_AR, DA_COPIA):
            (self.raiz / "versoes" / versao).mkdir(parents=True)
            (self.raiz / "versoes" / versao / "compose.prod.yaml").touch()
            (self.raiz / "versoes" / versao / "versao.env").write_text("RESUMO_DA_API=x\n", encoding="utf-8")
        (pasta / "conf").write_text("PROJETO=teste\n", encoding="utf-8", newline="\n")
        self._adaptar_os_roteiros()
        for nome, codigo in (("docker", _DOCKER), ("aws", _AWS), ("jq", _JQ), ("flock", ""), ("curl", "")):
            self._programa(nome, codigo)
        self.guardar_copia(COPIA)

    def _adaptar_os_roteiros(self) -> None:
        shutil.copytree(RAIZ / "infra/servidor", self.roteiros)
        comum = self.roteiros / "comum.sh"
        texto = comum.read_text(encoding="utf-8")
        for fixo, daqui in (
            ("RAIZ=/opt/club-manager\n", f"RAIZ={_no_bash(self.raiz)}\n"),
            ("source /etc/club-manager.conf", f"source {_no_bash(self.pasta / 'conf')}"),
            ("export HOME=/root\n", ""),
            ("/run/lock/club-manager", _no_bash(self.pasta / "trava")),
        ):
            assert texto.count(fixo) == 1, fixo
            texto = texto.replace(fixo, daqui)
        # O bash do Windows não cria atalho sem privilégio: a versão no ar fica num arquivo.
        texto += (
            '\nversao_atual() { cat "$RAIZ/atual"; }\nmarcar_atual() { printf %s "$1" >"$RAIZ/atual"; }\n'
        )
        comum.write_text(texto, encoding="utf-8", newline="\n")
        (self.raiz / "atual").write_text(NO_AR, encoding="utf-8")

    def _programa(self, nome: str, codigo: str) -> None:
        (self.pasta / f"{nome}.py").write_text(codigo, encoding="utf-8")
        programa = self.pasta / nome
        chamada = f'exec "{Path(sys.executable).as_posix()}" "{self.pasta.as_posix()}/{nome}.py" "$@"\n'
        # O Git Bash trocaria "s3://" e o nome do parâmetro, no jq, por um caminho do Windows.
        intocados = "*" if nome == "jq" else "s3://"
        prefixo = f"#!/usr/bin/env bash\nexport MSYS2_ARG_CONV_EXCL='{intocados}'\n"
        programa.write_text(prefixo + chamada, encoding="utf-8", newline="\n")
        programa.chmod(0o755)

    def guardar_copia(
        self, nome: str, *anonimizadas: str, lista: bool = False, completa: bool = True
    ) -> Path:
        """Uma cópia no S3. Sem `lista`, é de antes de as contas anonimizadas irem junto."""
        pasta = self.pasta / "s3/copias/backups" / nome
        pasta.mkdir(parents=True)
        anexos = io.BytesIO()
        with tarfile.open(fileobj=anexos, mode="w:gz") as tar:
            tar.addfile(tarfile.TarInfo("anexo.pdf"))
        arquivos = {
            "banco.dump": b"dump",
            "anexos.tar.gz": anexos.getvalue(),
            "versao.txt": f"{DA_COPIA}\n".encode(),
            "imagens.txt": f"RESUMO_DA_API=sha256:{'0' * 64}\nRESUMO_DO_SITE=sha256:{'0' * 64}\n".encode(),
            "contagens.txt": b"acesso_usuario|3\n",
        }
        if lista or anonimizadas:
            arquivos["anonimizadas.txt"] = "".join(f"{linha}\n" for linha in anonimizadas).encode()
        for arquivo, conteudo in arquivos.items():
            (pasta / arquivo).write_bytes(conteudo)
        if completa:
            somas = "".join(f"{hashlib.sha256(c).hexdigest()}  {a}\n" for a, c in arquivos.items())
            (pasta / "somas.txt").write_bytes(somas.encode())
        return pasta

    def rodar(self, roteiro: str, *argumentos: str) -> subprocess.CompletedProcess[str]:
        assert BASH
        (self.pasta / "estado.json").write_text(json.dumps(self.estado), encoding="utf-8")
        resultado = subprocess.run(  # noqa: S603
            [BASH, _no_bash(self.roteiros / roteiro), *argumentos],
            env={**os.environ, "PATH": f"{self.pasta}{os.pathsep}{os.environ['PATH']}"},
            capture_output=True,
            encoding="utf-8",
            errors="replace",
            timeout=180,
            check=False,
        )
        self.estado = json.loads((self.pasta / "estado.json").read_text(encoding="utf-8"))
        return resultado

    def restaurar(self, modo: str = "valer") -> subprocess.CompletedProcess[str]:
        return self.rodar("restaurar.sh", COPIA, modo)

    def feito(self) -> list[str]:
        arquivo = self.pasta / "feito.txt"
        return arquivo.read_text(encoding="utf-8").splitlines() if arquivo.exists() else []

    def lista_reaplicada(self) -> str:
        return (self.pasta / "lista.txt").read_text(encoding="utf-8")

    def versao_no_ar(self) -> str:
        return (self.raiz / "atual").read_text(encoding="utf-8")

    def nada_foi_trocado(self) -> None:
        assert self.estado["bancos"] == ["postgres", "clubmanager"]
        assert self.versao_no_ar() == NO_AR
        assert not [f for f in self.feito() if "trocou" in f or "extraiu" in f]
        paradas = [f for f in self.feito() if f in ("a stop api worker", "a start api worker")]
        assert paradas in ([], ["a stop api worker", "a start api worker"])


@pytest.fixture
def servidor(tmp_path: Path) -> Servidor:
    return Servidor(tmp_path)


COMO_ANTES = [
    "a up db",
    "b pull",
    "a stop api worker",
    "a extraiu os anexos",
    "a trocou os bancos",
    "b up",
]
COM_CONTAS = [
    "a up db",
    "a help reaplicar_anonimizacoes em restaurado_#",
    "a stop api worker",
    "a help reaplicar_anonimizacoes em restaurado_#",
    "a migrate --noinput em restaurado_#",
    "a reaplicar_anonimizacoes em restaurado_#",
    "a extraiu os anexos",
    "a trocou os bancos",
    "a up",
]


@precisa_do_bash
@pytest.mark.parametrize("tem_a_coluna", [True, False])
@pytest.mark.parametrize("copia_com_lista_vazia", [True, False])
def test_sem_ninguem_anonimizado_tudo_segue_como_antes(
    servidor: Servidor, tem_a_coluna: bool, copia_com_lista_vazia: bool
) -> None:
    servidor.estado["tem_a_coluna"] = tem_a_coluna
    if copia_com_lista_vazia:
        servidor.guardar_copia(MAIS_NOVA, lista=True)

    resultado = servidor.restaurar()

    assert resultado.returncode == 0, resultado.stdout + resultado.stderr
    assert servidor.feito() == COMO_ANTES
    assert servidor.versao_no_ar() == DA_COPIA


@precisa_do_bash
def test_quem_foi_anonimizado_depois_da_copia_e_anonimizado_antes_de_ela_entrar_no_ar(
    servidor: Servidor,
) -> None:
    servidor.estado["no_ar"] = [[BIA]]

    resultado = servidor.restaurar()

    assert resultado.returncode == 0, resultado.stdout + resultado.stderr
    assert servidor.feito() == COM_CONTAS
    assert servidor.lista_reaplicada() == f"{BIA}\n"
    # A versão da cópia pode não conhecer a anonimização: fica a que estava no ar.
    assert servidor.versao_no_ar() == NO_AR
    assert "Anonimizadas de novo: 1." in resultado.stdout


@precisa_do_bash
def test_num_servidor_novo_valem_as_listas_de_todas_as_copias(servidor: Servidor) -> None:
    """O banco no ar e a cópia do dia nada sabem: quem foi anonimizado só está nas cópias de antes."""
    servidor.guardar_copia("20260305T030000Z", BIA)
    servidor.guardar_copia("20260306T030000Z", BIA, CAIO)
    servidor.guardar_copia(MAIS_NOVA, lista=True)
    servidor.guardar_copia(INCOMPLETA, "uma cópia que não terminou", completa=False)

    resultado = servidor.restaurar()

    assert resultado.returncode == 0, resultado.stdout + resultado.stderr
    assert servidor.lista_reaplicada() == f"{BIA}\n{CAIO}\n"


@precisa_do_bash
def test_as_duas_listas_se_juntam_sem_repetir(servidor: Servidor) -> None:
    servidor.guardar_copia(MAIS_NOVA, BIA)
    servidor.estado["no_ar"] = [[BIA, CAIO]]

    assert servidor.restaurar().returncode == 0

    assert servidor.lista_reaplicada() == f"{BIA}\n{CAIO}\n"


@precisa_do_bash
def test_quem_e_anonimizado_enquanto_o_roteiro_roda_tambem_entra(servidor: Servidor) -> None:
    servidor.estado["no_ar"] = [[], [BIA]]

    resultado = servidor.restaurar()

    assert resultado.returncode == 0, resultado.stdout + resultado.stderr
    assert servidor.lista_reaplicada() == f"{BIA}\n"
    assert servidor.versao_no_ar() == NO_AR


@precisa_do_bash
@pytest.mark.parametrize(
    ("falha", "motivo"),
    [
        ("help", "Publique antes uma versão mais nova"),
        ("migrate", "O banco da cópia não foi atualizado"),
        ("reaplicar_anonimizacoes", "As contas não foram anonimizadas de novo"),
        ("sql", "Não deu para ler as contas"),
        ("s3 cp", "Não deu para baixar as contas"),
    ],
)
def test_qualquer_falha_mantem_o_banco_que_estava_no_ar(servidor: Servidor, falha: str, motivo: str) -> None:
    servidor.guardar_copia(MAIS_NOVA, CAIO)
    servidor.estado["no_ar"] = [[BIA]]
    servidor.estado["falha"] = falha

    resultado = servidor.restaurar()

    assert resultado.returncode == 1
    assert motivo in resultado.stderr
    servidor.nada_foi_trocado()
    # O erro de um comando pode mostrar dado: fica só no servidor.
    assert "Bia" not in resultado.stdout + resultado.stderr


@precisa_do_bash
@pytest.mark.parametrize(
    ("arquivo", "sumiu"), [("anonimizadas.txt", False), ("anonimizadas.txt", True), ("somas.txt", False)]
)
def test_a_lista_corrompida_de_outra_copia_para_tudo(servidor: Servidor, arquivo: str, sumiu: bool) -> None:
    pasta = servidor.guardar_copia(MAIS_NOVA, BIA)
    if sumiu:
        (pasta / arquivo).unlink()
    else:
        (pasta / arquivo).write_bytes(b"")

    resultado = servidor.restaurar()

    assert (resultado.returncode, "está corrompida" in resultado.stderr) == (1, True)
    servidor.nada_foi_trocado()


@precisa_do_bash
@pytest.mark.parametrize("linha", ["qualquer coisa", BIA.replace("|", ";"), BIA + " Bia Souza", BIA[:50]])
def test_uma_linha_estragada_para_tudo(servidor: Servidor, linha: str) -> None:
    servidor.estado["no_ar"] = [[CAIO, linha]]

    resultado = servidor.restaurar()

    assert (resultado.returncode, "linha estragada" in resultado.stderr) == (1, True)
    assert "Souza" not in resultado.stdout + resultado.stderr
    servidor.nada_foi_trocado()


@precisa_do_bash
def test_o_ensaio_so_diz_quantas(servidor: Servidor) -> None:
    servidor.guardar_copia(MAIS_NOVA, CAIO)
    servidor.estado["no_ar"] = [[BIA, CAIO]]

    resultado = servidor.restaurar("ensaio")

    assert resultado.returncode == 0, resultado.stdout + resultado.stderr
    assert "anonimizadas de novo, se a cópia as tiver: 2." in resultado.stdout
    assert BIA[:36] not in resultado.stdout
    assert servidor.feito() == ["a up db"]
    servidor.nada_foi_trocado()


@precisa_do_bash
@pytest.mark.parametrize("anonimizadas", [[BIA, CAIO], []])
def test_a_copia_leva_a_lista_conferida_antes_das_somas(servidor: Servidor, anonimizadas: list[str]) -> None:
    servidor.estado["no_ar"] = [anonimizadas]

    resultado = servidor.rodar("copiar.sh")

    assert resultado.returncode == 0, resultado.stdout + resultado.stderr
    enviados = (servidor.pasta / "enviados.txt").read_text(encoding="utf-8").split()
    assert enviados[-2:] == ["anonimizadas.txt", "somas.txt"]
    [nova] = [p for p in (servidor.pasta / "s3/copias/backups").iterdir() if p.name != COPIA]
    lista = (nova / "anonimizadas.txt").read_bytes()
    assert lista.decode().split() == anonimizadas
    assert hashlib.sha256(lista).hexdigest() in (nova / "somas.txt").read_text(encoding="utf-8")


@precisa_do_bash
def test_sem_a_lista_a_copia_nao_e_guardada(servidor: Servidor) -> None:
    servidor.estado["falha"] = "sql"

    resultado = servidor.rodar("copiar.sh")

    assert (resultado.returncode, "A cópia não foi guardada" in resultado.stderr) == (1, True)
    assert [p.name for p in (servidor.pasta / "s3/copias/backups").iterdir()] == [COPIA]


# O comando SQL de verdade, no PostgreSQL de verdade, até o comando que lê a lista.


def _consultas() -> list[str]:
    assert BASH
    banco = _no_bash(RAIZ / "infra/servidor/banco.sh")
    mostrar = '''printf '%s\\0' "$TEM_ANONIMIZADAS" "$ANONIMIZADAS" "$LINHA_DE_ANONIMIZADA"'''
    resultado = subprocess.run(  # noqa: S603
        [
            BASH,
            "-c",
            f"source '{banco}'; {mostrar}",
        ],
        capture_output=True,
        encoding="utf-8",
        check=True,
    )
    return resultado.stdout.split("\0")[:3]


@precisa_do_bash
@pytest.mark.django_db
def test_a_lista_que_o_banco_da_refaz_a_anonimizacao_com_a_mesma_data() -> None:
    em = datetime(2026, 3, 10, 2, 30, 15, 123456, tzinfo=UTC)
    dani, caio = apoio.criar_diretor("dani", Situacao.INATIVO), apoio.criar_diretor("caio")
    linha = f"{dani.id}|{em.isoformat()}\n"
    with mock.patch("sys.stdin", io.StringIO(linha)):
        call_command("reaplicar_anonimizacoes", stdout=io.StringIO())
    tem, lista, formato = _consultas()

    with connection.cursor() as cursor:
        cursor.execute("SET LOCAL TIME ZONE 'America/Sao_Paulo'")
        cursor.execute(tem)
        assert cursor.fetchone() == (1,)
        cursor.execute(lista)
        linhas = [registro[0] for registro in cursor.fetchall()]
        cursor.execute("SELECT %s ~ %s", [linhas[0], formato])
        assert cursor.fetchone() == (True,)
        cursor.execute("SET LOCAL TIME ZONE 'UTC'")

    assert linhas == [f"{dani.id}|2026-03-10T02:30:15.123456+00:00"]
    # Na cópia, a pessoa ainda estava lá.
    with mock.patch("sys.stdin", io.StringIO(linhas[0].replace(str(dani.id), str(caio.id)))):
        call_command("reaplicar_anonimizacoes", stdout=io.StringIO())
    assert Usuario.objects.get(pk=caio.pk).anonimizado_em == em
