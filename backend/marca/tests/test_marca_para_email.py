"""A marca que chega aos e-mails (RF-195, ADR-033): as cores calibradas, o escudo reduzido e o que falha."""

from io import BytesIO
from unittest import mock

import pytest
from django.core.files.storage import default_storage
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from kernel import correio
from marca.domain.ativos import TipoDeAtivo
from marca.domain.cores import CONTRASTE_MINIMO_AA, razao_de_contraste
from marca.models import AtivoDeMarca
from marca.services import email
from marca.services.ativos import validar_e_salvar_ativo
from marca.services.configuracao import atualizar_configuracao

pytestmark = pytest.mark.django_db


def _imagem(formato: str = "PNG", tamanho: tuple[int, int] = (600, 300)) -> bytes:
    saida = BytesIO()
    Image.new("RGBA", tamanho, (200, 0, 0, 255)).save(saida, formato)
    return saida.getvalue()


def _escudo(formato: str = "PNG", tamanho: tuple[int, int] = (600, 300)) -> AtivoDeMarca:
    arquivo = SimpleUploadedFile(
        f"escudo.{formato.lower()}", _imagem(formato, tamanho), content_type=f"image/{formato.lower()}"
    )
    return validar_e_salvar_ativo(arquivo, tipo=TipoDeAtivo.ESCUDO, ator_id=None)


def _configurar(cor: str = "#0B7A3B", escudo: AtivoDeMarca | None = None) -> None:
    atualizar_configuracao(
        ator_id=None,
        nome_do_clube="Clube Exemplo",
        cor_primaria=cor,
        cor_secundaria="#334155",
        cor_acento="#0369A1",
        tema_padrao="claro",
        escudo_id=escudo.id if escudo else None,
    )


def test_a_leitura_e_entregue_ao_kernel_ao_iniciar() -> None:
    assert correio.marca_registrada() is email.marca_para_email


def test_sem_configuracao_a_marca_e_a_mesma_que_o_kernel_usa_quando_nao_ha_leitura() -> None:
    assert email.marca_para_email() == correio.MARCA_NEUTRA


def test_a_marca_vigente_vai_com_a_cor_cheia_do_clube() -> None:
    _configurar("#0B7A3B")

    marca = email.marca_para_email()

    assert (marca.nome_do_clube, marca.cor, marca.escudo) == ("Clube Exemplo", "#0B7A3B", None)


@pytest.mark.parametrize("cor", ["#1D4ED8", "#F5C400", "#FFFFFF", "#000000", "#7F7F7F", "#FF0000", "#00FF7F"])
def test_o_texto_se_le_com_qualquer_cor_do_clube(cor: str) -> None:
    _configurar(cor)

    marca = email.marca_para_email()

    assert razao_de_contraste(marca.cor, marca.cor_do_texto) >= CONTRASTE_MINIMO_AA
    assert razao_de_contraste(marca.cor_do_link, "#FFFFFF") >= CONTRASTE_MINIMO_AA
    assert razao_de_contraste(marca.cor_do_link_no_escuro, "#11131C") >= CONTRASTE_MINIMO_AA


@pytest.mark.parametrize("formato", ["PNG", "WEBP"])
def test_o_escudo_vira_um_png_pequeno_sobre_uma_placa_clara(formato: str) -> None:
    _configurar(escudo=_escudo(formato))

    conteudo = email.marca_para_email().escudo

    assert conteudo is not None
    assert len(conteudo) < 40_000
    with Image.open(BytesIO(conteudo)) as imagem:
        assert (imagem.format, imagem.size, imagem.mode) == ("PNG", (128, 128), "RGBA")
        assert imagem.getchannel("A").getpixel((0, 0)) == 0  # o canto arredondado
        assert imagem.getpixel((64, 8)) == (255, 255, 255, 255)  # a placa
        assert imagem.getpixel((64, 64)) == (200, 0, 0, 255)  # o escudo, sem distorcer: 100 por 50
        assert imagem.getpixel((64, 34)) == (255, 255, 255, 255)


def test_o_escudo_e_preparado_uma_vez_so_e_o_novo_e_lido() -> None:
    _configurar(escudo=_escudo())
    primeiro = email.marca_para_email().escudo

    with mock.patch.object(default_storage, "open", side_effect=AssertionError("leu de novo")):
        assert email.marca_para_email().escudo == primeiro

    _configurar(escudo=_escudo(tamanho=(300, 600)))
    assert email.marca_para_email().escudo != primeiro


def test_sem_o_arquivo_do_escudo_ficam_o_nome_e_a_cor(caplog: pytest.LogCaptureFixture) -> None:
    ativo = _escudo()
    _configurar(escudo=ativo)
    default_storage.delete(ativo.chave)

    marca = email.marca_para_email()

    assert (marca.nome_do_clube, marca.cor, marca.escudo) == ("Clube Exemplo", "#0B7A3B", None)
    assert ativo.chave not in caplog.text
