"""Formato dos dados que identificam um usuário (regras 4, 5 e 7 da especificação funcional)."""

import re
import unicodedata

_NOME_DE_USUARIO = re.compile(r"[A-Za-z0-9._-]{3,30}")
_TELEFONE = re.compile(r"\+?[0-9]{8,15}")
_SEPARADORES_DE_TELEFONE = re.compile(r"[\s().-]")
# Letras e acentos que o Unicode não classifica como invisíveis, mas que não aparecem na tela.
_NAO_APARECEM = re.compile(
    "[\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u2800\u3164\ufe00-\ufe0f\uffa0\U000e0100-\U000e01ef]"
)


def nome_de_usuario_valido(nome_de_usuario: str) -> bool:
    """De 3 a 30 caracteres: letras sem acento, números, ponto, hífen e sublinhado."""
    return _NOME_DE_USUARIO.fullmatch(nome_de_usuario) is not None


def normalizar_email(email: str) -> str:
    """O e-mail é comparado e guardado em minúsculas, para o mesmo endereço nunca virar duas contas."""
    return email.strip().lower()


def email_sem_letra_parecida(email_normalizado: str) -> bool:
    """Só letras sem acento, e nenhum domínio internacional, nem na forma `xn--`.

    Letras de outros alfabetos são iguais às nossas na tela: um domínio parecido enganaria quem confere o
    endereço, e o mesmo domínio escrito das duas formas viraria duas contas. Vale para o e-mail que entra;
    quem já tem um assim continua entrando.
    """
    _, _, dominio = email_normalizado.rpartition("@")
    return email_normalizado.isascii() and not any(
        parte.startswith("xn--") for parte in dominio.lower().split(".")
    )


def normalizar_nome(nome: str) -> str:
    """O acento fica junto da letra (NFC): o mesmo nome tem uma escrita só."""
    return unicodedata.normalize("NFC", nome).strip()


def nome_so_com_o_que_aparece(nome: str) -> bool:
    """Sem caractere de controle, invisível ou que inverta a ordem do texto. O único espaço é o comum."""
    return nome.isprintable() and _NAO_APARECEM.search(nome) is None


def normalizar_telefone(telefone: str) -> str:
    """Tira espaços, parênteses, pontos e hifens; mantém os dígitos e o `+` inicial.

    Só separadores não vira vazio: vazio quer dizer "sem telefone", e um engano não pode apagar o número.
    """
    return _SEPARADORES_DE_TELEFONE.sub("", telefone) or telefone.strip()


def telefone_valido(telefone_normalizado: str) -> bool:
    """De 8 a 15 dígitos, com `+` opcional na frente. Não confere operadora nem país."""
    return _TELEFONE.fullmatch(telefone_normalizado) is not None
