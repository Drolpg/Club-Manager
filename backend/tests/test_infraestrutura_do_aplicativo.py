"""Onde o APK fica e por onde passa: fora da cópia diária, e só leitura para o proxy (ADR-035)."""

import re
from pathlib import Path

from aplicativo.services.versoes import TAMANHO_MAXIMO
from tests.test_infraestrutura import _ler

RAIZ = Path(__file__).resolve().parents[2]
VOLUME = "aplicativo-data"


def test_o_volume_e_so_da_api_e_o_proxy_apenas_le() -> None:
    base = _ler("compose.yaml")
    pasta = base["services"]["api"]["environment"]["APLICATIVO_ROOT"]
    usos = {
        nome: [volume for volume in servico.get("volumes", []) if volume.startswith(f"{VOLUME}:")]
        for nome, servico in base["services"].items()
    }

    assert VOLUME in base["volumes"]
    assert {nome: uso for nome, uso in usos.items() if uso} == {
        "api": [f"{VOLUME}:{pasta}"],
        "web": [f"{VOLUME}:/aplicativo:ro"],
    }


def test_o_arquivo_nao_entra_na_copia_diaria() -> None:
    """A cópia leva `MEDIA_ROOT` inteiro. O registro da versão vai nela, com o banco."""
    ambiente = _ler("compose.yaml")["services"]["api"]["environment"]
    copia = (RAIZ / "infra/servidor/comum.sh").read_text(encoding="utf-8")

    assert not Path(ambiente["APLICATIVO_ROOT"]).is_relative_to(ambiente["MEDIA_ROOT"])
    assert f"tar -C {ambiente['MEDIA_ROOT']} " in copia
    assert ambiente["APLICATIVO_ROOT"] not in copia


def test_a_pasta_do_volume_nao_esconde_o_codigo_da_api() -> None:
    """`/app/aplicativo` é o próprio módulo: um volume ali o tiraria do ar."""
    pasta = Path(_ler("compose.yaml")["services"]["api"]["environment"]["APLICATIVO_ROOT"])

    assert pasta.parent == Path("/app")
    assert not (RAIZ / "backend" / pasta.name / "__init__.py").exists()
    assert str(pasta) in (RAIZ / "backend/Dockerfile").read_text(encoding="utf-8")


def test_o_proxy_deixa_passar_o_maior_arquivo_e_pouco_mais() -> None:
    proxy = (RAIZ / "frontend/Caddyfile").read_text(encoding="utf-8")
    do_aplicativo = proxy.split("handle /api/v1/aplicativo/versoes/* {")[1].split("\n\thandle ")[0]
    limite = re.search(r"max_size (\d+)MB", do_aplicativo)

    assert limite
    assert TAMANHO_MAXIMO < int(limite[1]) * 10**6 <= TAMANHO_MAXIMO + 10**6
    assert "root * /aplicativo" in do_aplicativo


def test_a_impressao_vem_so_do_ambiente() -> None:
    ambiente = _ler("compose.yaml")["services"]["api"]["environment"]
    env = (RAIZ / "infra/servidor/comum.sh").read_text(encoding="utf-8")

    assert ambiente["IMPRESSAO_DO_APLICATIVO"] == "${IMPRESSAO_DO_APLICATIVO:-}"
    assert "linha_do_env IMPRESSAO_DO_APLICATIVO" in env


def test_cada_chamada_pede_no_maximo_dez_parametros() -> None:
    """Com onze, a AWS recusa a chamada inteira, e o servidor não publica."""
    roteiro = (RAIZ / "infra/servidor/comum.sh").read_text(encoding="utf-8")
    chamadas = roteiro.split("aws ssm get-parameters")[1:]
    pedidos = [re.findall(r'"/\$PROJETO/([\w/-]+)"', chamada.split(')"')[0]) for chamada in chamadas]
    lidos = set(re.findall(r"parametro ((?:config|segredos)/[\w-]+)", roteiro))

    assert all(0 < len(nomes) <= 10 for nomes in pedidos)
    assert lidos <= {nome for nomes in pedidos for nome in nomes}


def test_desmontar_apaga_tudo_o_que_foi_gravado() -> None:
    gravados = set(
        re.findall(
            r"^(?:sortear|gravar|pedir) ([\w-]+)",
            (RAIZ / "infra/segredos.sh").read_text(encoding="utf-8"),
            re.MULTILINE,
        )
    )
    desmontar = (RAIZ / "infra/desmontar.sh").read_text(encoding="utf-8")

    assert "impressao-do-aplicativo" in gravados
    assert {nome for nome in gravados if nome not in desmontar} == set()
