"""Entrar com senha (RF-006), e as sessões do site."""

import uuid

from django.contrib.auth import SESSION_KEY
from django.contrib.sessions.models import Session
from django.db.models import Q
from django.utils import timezone

from acesso.domain.identificacao import normalizar_email
from acesso.models import Situacao, Usuario
from kernel import rate_limit
from kernel.errors import BusinessError

# 5 senhas erradas em 15 minutos bloqueiam o login da conta no lugar de onde vieram (ADR-032). Só por conta,
# qualquer um de fora deixaria o admin sem entrar com cinco senhas erradas.
LIMITE_DE_TENTATIVAS = 5
# O teto da conta, somando todos os lugares, segura quem tenta adivinhar a senha a partir de muitos.
LIMITE_DA_CONTA = 50
JANELA_DE_TENTATIVAS = 15 * 60
_POR_LUGAR = "login"
_POR_CONTA = "login-conta"


def credenciais_invalidas() -> BusinessError:
    # A mesma resposta para conta inexistente, senha errada e conta inativa (RN-025).
    return BusinessError("CREDENCIAIS_INVALIDAS", "Usuário ou senha inválidos.", status=401)


def _chave_da_conta(identificador: str, usuario: Usuario | None) -> str:
    """Nome de usuário e e-mail da mesma conta contam juntos; conta inexistente conta pelo que foi digitado.

    A senha guardada entra na chave: quem a redefine provou que é o dono do e-mail, e recomeça do zero. O que
    vai para o cache é só o resumo da chave.
    """
    return f"{usuario.id}:{usuario.password}" if usuario else identificador


def _errou(conta: str, lugar: str) -> BusinessError:
    rate_limit.hit(_POR_LUGAR, lugar, window=JANELA_DE_TENTATIVAS)
    rate_limit.hit(_POR_CONTA, conta, window=JANELA_DE_TENTATIVAS)
    return credenciais_invalidas()


def autenticar(*, identificador: str, senha: str, origem: str) -> Usuario:
    """Devolve o usuário ativo dono das credenciais, ou levanta o erro correspondente."""
    identificador = normalizar_email(identificador)
    usuario = Usuario.objects.filter(
        Q(nome_de_usuario__iexact=identificador) | Q(email__iexact=identificador)
    ).first()
    conta = _chave_da_conta(identificador, usuario)
    lugar = f"{conta}|{origem}"

    if rate_limit.exceeded(_POR_LUGAR, lugar, limit=LIMITE_DE_TENTATIVAS) or rate_limit.exceeded(
        _POR_CONTA, conta, limit=LIMITE_DA_CONTA
    ):
        raise BusinessError(
            "MUITAS_TENTATIVAS", "Muitas tentativas. Espere alguns minutos e tente de novo.", status=429
        )

    if usuario is None:
        # Calcula um hash mesmo assim, para o tempo de resposta não revelar que a conta não existe.
        Usuario().set_password(senha)
        raise _errou(conta, lugar)

    if not usuario.check_password(senha):
        raise _errou(conta, lugar)

    if usuario.situacao == Situacao.AGUARDANDO_VERIFICACAO:
        raise BusinessError("EMAIL_NAO_VERIFICADO", "Falta verificar o seu e-mail para entrar.", status=403)
    if usuario.situacao != Situacao.ATIVO:
        raise credenciais_invalidas()

    # Só a deste lugar: a soma da conta segue contando quem erra em outro enquanto o dono entra.
    rate_limit.reset(_POR_LUGAR, lugar)
    return usuario


def encerrar_todas_do_site(usuario_id: uuid.UUID) -> None:
    """Apaga as sessões do usuário no site: sem isso, a de um computador perdido voltaria com a reativação.

    De quem é a sessão só se sabe abrindo cada uma. São poucas: as vencidas ficam de fora.
    """
    for sessao in Session.objects.filter(expire_date__gt=timezone.now()):
        if sessao.get_decoded().get(SESSION_KEY) == str(usuario_id):
            sessao.delete()
