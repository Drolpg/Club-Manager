"""Tokens dos links de verificação e de troca de e-mail, assinados com a chave do sistema.

Não ficam guardados em lugar nenhum.
"""

import uuid
from datetime import timedelta

from django.core import signing

from acesso.domain.cadastro import PRAZO_DE_VERIFICACAO
from acesso.models import Usuario
from kernel.errors import BusinessError

_SAL = "acesso.verificacao-de-email"
_SAL_DA_TROCA = "acesso.troca-de-email"
PRAZO_DA_TROCA_DE_EMAIL = timedelta(hours=24)


def link_invalido() -> BusinessError:
    return BusinessError("LINK_INVALIDO", "Este link é inválido ou venceu. Peça outro.", status=400)


def gerar_token_de_verificacao(usuario: Usuario) -> str:
    return signing.dumps({"u": str(usuario.id), "e": usuario.email}, salt=_SAL)


def ler_token_de_verificacao(token: str) -> tuple[uuid.UUID, str]:
    """Devolve o ID do usuário e o e-mail a verificar, ou levanta `LINK_INVALIDO`."""
    try:
        dados = signing.loads(token, salt=_SAL, max_age=PRAZO_DE_VERIFICACAO)
        return uuid.UUID(dados["u"]), str(dados["e"])
    except (signing.BadSignature, KeyError, ValueError, TypeError) as erro:
        raise link_invalido() from erro


def gerar_token_da_troca(troca_id: uuid.UUID) -> str:
    """Só o ID da troca. O uso único e o cancelamento vêm da situação dela."""
    return signing.dumps({"t": str(troca_id)}, salt=_SAL_DA_TROCA)


def ler_token_da_troca(token: str) -> uuid.UUID:
    try:
        dados = signing.loads(token, salt=_SAL_DA_TROCA, max_age=PRAZO_DA_TROCA_DE_EMAIL)
        return uuid.UUID(dados["t"])
    except (signing.BadSignature, KeyError, ValueError, TypeError) as erro:
        raise link_invalido() from erro
