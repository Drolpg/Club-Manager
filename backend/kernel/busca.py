"""A busca por texto das listas (RF-172): o parâmetro `busca` e a condição que ele vira no banco.

Só recorta o que a lista já mostraria: quem chama confere a permissão antes e soma a condição aos filtros. O
texto digitado pode ser nome ou e-mail de alguém, e por isso não vai para o log.
"""

import unicodedata

from django.db.models import Q
from rest_framework import serializers

MINIMO = 2
MAXIMO = 100


def campo_de_busca() -> serializers.CharField:
    """O parâmetro `busca`. O tamanho conta sem os espaços das pontas."""
    return serializers.CharField(
        required=False,
        min_length=MINIMO,
        max_length=MAXIMO,
        help_text="Trecho do texto, sem diferenciar maiúscula nem acento. `%` e `_` valem como texto.",
    )


def contem(busca: str, *campos: str) -> Q:
    """A condição de algum dos `campos` conter `busca`, sem diferenciar maiúscula nem acento.

    O `unaccent` do PostgreSQL vale dos dois lados, e o Django escapa `%`, `_` e a barra. Só a letra já
    acentuada é reconhecida: o acento que chega separado da letra é juntado a ela antes.
    """
    texto = unicodedata.normalize("NFC", busca)
    condicao = Q()
    for campo in campos:
        condicao |= Q((f"{campo}__unaccent__icontains", texto))
    return condicao
