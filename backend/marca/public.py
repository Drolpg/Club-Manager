"""API pública do módulo `marca`.

É o único arquivo deste módulo que outros módulos podem importar (docs/sdd/02-plan.md).
"""

from marca.services.configuracao import (
    MarcaParaPdf,
    MarcaPublica,
    obter_configuracao_vigente,
    obter_marca_para_pdf,
)


def configuracao_vigente() -> MarcaPublica:
    """Retorna a configuração de marca vigente e os três temas derivados."""
    return obter_configuracao_vigente()


def marca_para_pdf() -> MarcaParaPdf:
    """Retorna nome, cor primária e bytes do escudo (se houver) para cabeçalho de PDFs."""
    return obter_marca_para_pdf()


__all__ = (
    "MarcaParaPdf",
    "MarcaPublica",
    "configuracao_vigente",
    "marca_para_pdf",
)
