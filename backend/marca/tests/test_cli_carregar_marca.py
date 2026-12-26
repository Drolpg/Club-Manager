"""Testes do comando CLI idempotente `carregar_marca` (CA-17)."""

from io import BytesIO, StringIO
from pathlib import Path

import pytest
from django.core.management import CommandError, call_command
from PIL import Image

from auditoria import public as auditoria
from marca import public as marca_public
from marca.models import AtivoDeMarca, ConfiguracaoDeMarca


def _salvar_imagem(caminho: Path, formato: str, cor: tuple[int, int, int, int]) -> None:
    buf = BytesIO()
    Image.new("RGBA", (32, 32), cor).save(buf, format=formato)
    caminho.write_bytes(buf.getvalue())


@pytest.mark.django_db
def test_ca17_carregar_marca_aplica_identidade_e_eh_idempotente(tmp_path: Path) -> None:
    escudo = tmp_path / "escudo.png"
    simbolo = tmp_path / "simbolo.webp"
    icones_dir = tmp_path / "icones"
    icones_dir.mkdir()
    _salvar_imagem(escudo, "PNG", (200, 16, 46, 255))
    _salvar_imagem(simbolo, "WEBP", (15, 23, 42, 255))
    _salvar_imagem(icones_dir / "inicio.png", "PNG", (10, 20, 30, 255))
    _salvar_imagem(icones_dir / "financeiro.webp", "WEBP", (40, 50, 60, 255))

    saida1 = StringIO()
    call_command(
        "carregar_marca",
        "--nome",
        "Atlético Cliente",
        "--cor-primaria",
        "#C8102E",
        "--cor-secundaria",
        "#111827",
        "--cor-acento",
        "#0F766E",
        "--tema",
        "neutro",
        "--escudo",
        str(escudo),
        "--simbolo",
        str(simbolo),
        "--icones-dir",
        str(icones_dir),
        stdout=saida1,
    )

    vigente = marca_public.configuracao_vigente()
    assert vigente.nome_do_clube == "Atlético Cliente"
    assert vigente.cor_primaria == "#C8102E"
    assert vigente.tema_padrao == "neutro"
    assert vigente.escudo_ativo_id is not None
    assert vigente.simbolo_secundario_ativo_id is not None
    assert vigente.icones_ativos_ids["inicio"] is not None
    assert vigente.icones_ativos_ids["financeiro"] is not None
    assert vigente.icones_ativos_ids["eventos"] is None
    assert AtivoDeMarca.objects.count() == 4

    config = ConfiguracaoDeMarca.objects.get()
    auditoria_inicial = auditoria.historico_do_item("marca.configuracao", config.id)
    assert len(auditoria_inicial) == 1
    assert auditoria_inicial[0].ator_id is None

    # Reexecução idêntica: não cria novos ativos nem novo registro de auditoria.
    saida2 = StringIO()
    call_command(
        "carregar_marca",
        "--nome",
        "Atlético Cliente",
        "--cor-primaria",
        "#C8102E",
        "--cor-secundaria",
        "#111827",
        "--cor-acento",
        "#0F766E",
        "--tema",
        "neutro",
        "--escudo",
        str(escudo),
        "--simbolo",
        str(simbolo),
        "--icones-dir",
        str(icones_dir),
        stdout=saida2,
    )

    assert "idêntica" in saida2.getvalue().lower() or "atualizada" in saida2.getvalue().lower()
    assert AtivoDeMarca.objects.count() == 4
    assert len(auditoria.historico_do_item("marca.configuracao", config.id)) == 1


@pytest.mark.django_db
def test_carregar_marca_rejeita_arquivo_svg_ou_inexistente(tmp_path: Path) -> None:
    svg = tmp_path / "escudo.svg"
    svg.write_text("<svg></svg>", encoding="utf-8")

    with pytest.raises(CommandError):
        call_command("carregar_marca", "--escudo", str(svg))

    with pytest.raises(CommandError):
        call_command("carregar_marca", "--escudo", str(tmp_path / "nao-existe.png"))

    assert AtivoDeMarca.objects.count() == 0
    assert ConfiguracaoDeMarca.objects.count() == 0
