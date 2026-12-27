"""Entrar com senha (RF-006), e as sessões do site."""

import uuid

from django.contrib.auth import SESSION_KEY, login, logout
from django.contrib.sessions.models import Session
from django.db import transaction
from django.db.models import Q
from django.http import HttpRequest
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


def _contar_tentativa(conta: str, lugar: str) -> None:
    """Conta antes de a senha ser conferida: contando depois, pedidos simultâneos passavam do limite.

    A tentativa barrada é descontada, porque nenhuma senha foi conferida nela.
    """
    contadas: list[tuple[str, str]] = []
    for escopo, chave, limite in (
        (_POR_LUGAR, lugar, LIMITE_DE_TENTATIVAS),
        (_POR_CONTA, conta, LIMITE_DA_CONTA),
    ):
        contadas.append((escopo, chave))
        if rate_limit.hit(escopo, chave, window=JANELA_DE_TENTATIVAS) > limite:
            for contada in contadas:
                rate_limit.undo(*contada)
            raise BusinessError(
                "MUITAS_TENTATIVAS", "Muitas tentativas. Espere alguns minutos e tente de novo.", status=429
            )


def autenticar(*, identificador: str, senha: str, origem: str) -> Usuario:
    """Devolve o usuário ativo dono das credenciais, ou levanta o erro correspondente."""
    identificador = normalizar_email(identificador)
    usuario = Usuario.objects.filter(
        Q(nome_de_usuario__iexact=identificador) | Q(email__iexact=identificador)
    ).first()
    conta = _chave_da_conta(identificador, usuario)
    lugar = f"{conta}|{origem}"

    _contar_tentativa(conta, lugar)

    if usuario is None:
        # Calcula um hash mesmo assim, para o tempo de resposta não revelar que a conta não existe.
        Usuario().set_password(senha)
        raise credenciais_invalidas()

    if not usuario.check_password(senha):
        raise credenciais_invalidas()

    # Na conta, o acerto só desconta a si mesmo: a soma segue contando quem erra em outro lugar.
    rate_limit.undo(_POR_CONTA, conta)
    if usuario.situacao == Situacao.ATIVO:
        rate_limit.reset(_POR_LUGAR, lugar)
        return usuario

    rate_limit.undo(_POR_LUGAR, lugar)
    if usuario.situacao == Situacao.AGUARDANDO_VERIFICACAO:
        raise BusinessError("EMAIL_NAO_VERIFICADO", "Falta verificar o seu e-mail para entrar.", status=403)
    raise credenciais_invalidas()


def travar_para_abrir(conferido: Usuario) -> None:
    """Trava a conta e recusa se ela mudou desde a conferência. Chame na transação que abre a sessão.

    A senha é conferida sem trava, porque é lento de propósito. A senha, o e-mail, o vínculo com o Google ou a
    situação podem mudar nesse meio, e a sessão sobreviveria ao encerramento das outras (RF-153, RF-183).
    """
    atual = Usuario.objects.select_for_update().filter(pk=conferido.pk).first()
    if (
        atual is None
        or not atual.is_active
        or (atual.password, atual.email, atual.google_sub)
        != (conferido.password, conferido.email, conferido.google_sub)
    ):
        raise credenciais_invalidas()


@transaction.atomic
def abrir_no_site(request: HttpRequest, usuario: Usuario) -> None:
    """Abre a sessão do site para quem já provou quem é, se nada mudou na conta desde então."""
    travar_para_abrir(usuario)
    login(request, usuario)
    # O `login` só gravaria o dono da sessão no fim da requisição, fora desta transação, e quem encerra as
    # sessões da conta não a acharia. A chave nova grava já, e também impede fixação de sessão.
    request.session.cycle_key()


def sair_do_site_se_for(request: HttpRequest, usuario_id: uuid.UUID) -> None:
    """Tira da requisição a sessão que já foi apagada do banco; gravá-la no fim daria erro ao cliente."""
    if request.session.get(SESSION_KEY) == str(usuario_id):
        logout(request)


def encerrar_todas_do_site(usuario_id: uuid.UUID) -> None:
    """Apaga as sessões do usuário no site: sem isso, a de um computador perdido voltaria com a reativação.

    De quem é a sessão só se sabe abrindo cada uma. São poucas: as vencidas ficam de fora.
    """
    for sessao in Session.objects.filter(expire_date__gt=timezone.now()):
        if sessao.get_decoded().get(SESSION_KEY) == str(usuario_id):
            sessao.delete()
