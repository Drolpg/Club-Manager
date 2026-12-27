"""A marca que os e-mails usam, entregue ao `kernel` por uma porta (ADR-033)."""

import logging
from functools import lru_cache
from io import BytesIO

from django.core.files.storage import default_storage
from PIL import Image, ImageDraw

from kernel.correio import MarcaDoEmail
from marca.domain.ativos import MAX_PIXELS_DECODIFICACAO
from marca.domain.cores import (
    COR_ACENTO_PADRAO,
    COR_PRIMARIA_PADRAO,
    COR_SECUNDARIA_PADRAO,
    NOME_PADRAO,
    derivar_temas,
)
from marca.models import ConfiguracaoDeMarca

logger = logging.getLogger(__name__)

# O dobro do tamanho em que aparece, para as telas densas.
_LADO = 128
_MARGEM = 14
_RAIO = 28
_BRANCO = (255, 255, 255)


@lru_cache(maxsize=4)
def _escudo_reduzido(chave: str) -> bytes:
    """O escudo em PNG pequeno, sobre uma placa branca de cantos redondos.

    O ativo é imutável, então a chave basta para guardar o resultado: um aviso a toda a diretoria reduz a
    imagem uma vez só. A placa vai na imagem porque, na tela escura, o programa de e-mail escurece o fundo
    e não mexe nela: sem a placa, um escudo de traço escuro sumiria. O WebP vira PNG, que todo programa
    abre.
    """
    with default_storage.open(chave, "rb") as arquivo:
        dados = arquivo.read()
    Image.MAX_IMAGE_PIXELS = MAX_PIXELS_DECODIFICACAO
    with Image.open(BytesIO(dados)) as original:
        escudo = original.convert("RGBA")
    util = _LADO - 2 * _MARGEM
    escudo.thumbnail((util, util), Image.Resampling.LANCZOS)
    placa = Image.new("RGBA", (_LADO, _LADO), (*_BRANCO, 255))
    placa.alpha_composite(escudo, ((_LADO - escudo.width) // 2, (_LADO - escudo.height) // 2))
    placa.putalpha(_cantos_redondos())
    saida = BytesIO()
    placa.save(saida, "PNG", optimize=True)
    return saida.getvalue()


def _cantos_redondos() -> Image.Image:
    # Desenhado maior e reduzido, porque a Pillow não suaviza a borda.
    escala = 4
    mascara = Image.new("L", (_LADO * escala, _LADO * escala), 0)
    ImageDraw.Draw(mascara).rounded_rectangle(
        (0, 0, _LADO * escala - 1, _LADO * escala - 1), radius=_RAIO * escala, fill=255
    )
    return mascara.resize((_LADO, _LADO), Image.Resampling.LANCZOS)


def _escudo(chave: str | None) -> bytes | None:
    """Sem o arquivo, ou com um que não abre, o e-mail sai com o nome e a cor do clube, sem a imagem."""
    if chave is None:
        return None
    try:
        return _escudo_reduzido(chave)
    except (OSError, ValueError, Image.DecompressionBombError) as erro:
        logger.warning("O escudo não foi preparado para o e-mail: %s", type(erro).__name__)
        return None


def marca_para_email() -> MarcaDoEmail:
    """Nome, escudo e cores vigentes. A cor do clube vai cheia sempre que a letra sobre ela passa no AA."""
    config = ConfiguracaoDeMarca.objects.select_related("escudo").filter(singleton=True).first()
    if config is None:
        nome, chave = NOME_PADRAO, None
        cores = (COR_PRIMARIA_PADRAO, COR_SECUNDARIA_PADRAO, COR_ACENTO_PADRAO)
    else:
        nome, chave = config.nome_do_clube, config.escudo.chave if config.escudo else None
        cores = (config.cor_primaria, config.cor_secundaria, config.cor_acento)
    temas = derivar_temas(*cores).temas
    return MarcaDoEmail(
        nome_do_clube=nome,
        cor=temas["claro"]["--destaque-acao"],
        cor_do_texto=temas["claro"]["--destaque-texto-sobre-acao"],
        cor_do_link=temas["claro"]["--marca-texto-destaque"],
        cor_do_link_no_escuro=temas["escuro"]["--marca-texto-destaque"],
        escudo=_escudo(chave),
    )
