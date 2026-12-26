"""O arquivo que o worker gravou e não chegou a concluir sai na rotina: pode ser "Meus dados" (ADR-020)."""

from collections.abc import Iterator
from datetime import timedelta

import pytest
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage

from relatorios.services import geracao, pedidos, rotina_diaria
from relatorios.tests import apoio_pedidos
from relatorios.tests.apoio_pedidos import em, local, na_fila
from tests import apoio
from tests.apoio import Usuario

pytestmark = pytest.mark.django_db

AGORA = local(2026, 11, 27, 3, 0)


@pytest.fixture(autouse=True)
def _ambiente() -> Iterator[None]:
    with apoio_pedidos.tipos_de_teste():
        yield
    try:
        nomes = default_storage.listdir("relatorios")[1]
    except FileNotFoundError:
        return
    for nome in nomes:
        default_storage.delete(f"relatorios/{nome}")


@pytest.fixture
def gestor(diretor: Usuario) -> Usuario:
    apoio.dar_cargo(diretor)
    return diretor


def _gravar(chave: str) -> str:
    return default_storage.save(chave, ContentFile(b"dados de quem pediu"))


def _rodar() -> dict[str, int]:
    with em(AGORA):
        return rotina_diaria.executar(AGORA)


@pytest.mark.parametrize("extensao", ["pdf", "csv", "zip"])
def test_o_arquivo_do_pedido_que_parou_de_gerar_sai(gestor: Usuario, extensao: str) -> None:
    with em(AGORA - timedelta(hours=2)):
        pedido = na_fila(gestor)
        pedidos.iniciar_geracao(pedido.id)
    chave = _gravar(f"relatorios/{pedido.id}.{extensao}")

    _rodar()

    assert not default_storage.exists(chave)


def test_o_arquivo_de_uma_falha_antiga_tambem_sai(gestor: Usuario) -> None:
    with em(AGORA - timedelta(days=30)):
        pedido = na_fila(gestor)
        pedidos.iniciar_geracao(pedido.id)
        pedidos.falhar(pedido.id, "PARADO")
    chave = _gravar(f"relatorios/{pedido.id}.zip")

    assert _rodar() == {"expirados": 0, "parados": 0, "erros": 0}

    assert not default_storage.exists(chave)


def test_so_sai_o_arquivo_de_pedido_que_falhou(gestor: Usuario) -> None:
    with em(AGORA - timedelta(minutes=10)):
        gerando = na_fila(gestor)
        pedidos.iniciar_geracao(gerando.id)
        pronto = na_fila(gestor)
        geracao.gerar(pronto.id)
    pronto.refresh_from_db()
    ficam = [
        pronto.arquivo_chave,
        _gravar(f"relatorios/{gerando.id}.pdf"),
        _gravar("relatorios/leia-me.txt"),
        _gravar("relatorios/------------------------------------.pdf"),
        _gravar("relatorios/019a0000-0000-7000-8000-000000000000.pdf"),
    ]

    assert _rodar()["erros"] == 0

    assert [chave for chave in ficam if not default_storage.exists(chave)] == []
