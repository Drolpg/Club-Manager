"""O que entra no lugar dos dados de uma conta anonimizada, e como se acha um nome citado num texto."""

import re
import unicodedata
import uuid
from dataclasses import dataclass


@dataclass(frozen=True)
class Marcadores:
    nome: str
    nome_de_usuario: str
    email: str


def marcadores(usuario_id: uuid.UUID) -> Marcadores:
    """Os marcadores da conta. Dependem só do ID: repetir dá o mesmo resultado.

    O fim do UUID 7 é aleatório; o começo é a data do cadastro e não entra no que as telas mostram. Os
    dois-pontos não passam no cadastro, então ninguém ocupa o marcador. O domínio `.invalid` nunca recebe
    mensagem.
    """
    codigo = usuario_id.hex
    return Marcadores(
        nome=f"Diretor removido {codigo[-8:].upper()}",
        nome_de_usuario=f"removido:{codigo[-12:]}",
        email=f"{codigo}@anonimizado.invalid",
    )


def cita(texto: str, nome: str) -> bool:
    """Se o texto traz o nome inteiro, sem diferenciar maiúsculas. "Ana" não é citada em "semana".

    O acento pode vir junto da letra ou separado dela, e na tela os dois são iguais.
    """
    texto, nome = unicodedata.normalize("NFC", texto), unicodedata.normalize("NFC", nome).strip()
    if not nome:
        return False
    letra = r"[^\W\d_]"
    return re.search(rf"(?<!{letra}){re.escape(nome)}(?!{letra})", texto, re.IGNORECASE) is not None
