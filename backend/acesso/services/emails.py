"""E-mails transacionais do acesso. São chamados pelas tarefas, depois do commit.

Cada função recebe só um ID e monta o link na hora de enviar: nenhum token passa pela fila.
"""

import uuid

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from acesso.models import Situacao, TrocaDeEmail, Usuario
from acesso.services.tokens import gerar_token_da_troca, gerar_token_de_verificacao


class FalhaNoEnvio(Exception):
    """O e-mail não saiu. Leva só o tipo do erro: o do servidor de e-mail pode trazer o endereço."""


def _enviar(*, assunto: str, corpo: str, para: str) -> None:
    falha = ""
    try:
        send_mail(subject=assunto, message=corpo, from_email=None, recipient_list=[para])
    except Exception as erro:
        falha = type(erro).__name__
    # Fora do `except`, para o erro original não ir junto no rastro que o worker escreve no log.
    if falha:
        raise FalhaNoEnvio(falha)


def avisar_nome_corrigido(usuario_id: uuid.UUID) -> None:
    """Sem nenhum dos nomes: quem corrige escolhe o texto, e ele sairia num e-mail assinado pelo clube."""
    usuario = Usuario.objects.filter(pk=usuario_id, situacao=Situacao.ATIVO).first()
    if usuario is None:
        return
    _enviar(
        assunto="Seu nome foi alterado no Club Manager",
        corpo=(
            "Olá.\n\n"
            "O nome da sua conta no Club Manager foi alterado por quem administra o clube. O nome novo "
            "aparece também nos registros antigos. O seu nome de usuário não mudou.\n\n"
            f"Para conferir como ficou, entre em {settings.SITE_URL} e abra o seu perfil. Se o nome estiver "
            "errado, fale com o administrador do clube."
        ),
        para=usuario.email,
    )


def _troca_em_aberto(troca_id: uuid.UUID) -> TrocaDeEmail | None:
    troca = TrocaDeEmail.objects.select_related("usuario").filter(pk=troca_id).first()
    return troca if troca and troca.vale_em(timezone.now()) and troca.usuario.is_active else None


def enviar_link_da_troca(troca_id: uuid.UUID) -> None:
    """Ao endereço novo. Não diz de quem é a conta: um engano na digitação leva a mensagem a um estranho."""
    troca = _troca_em_aberto(troca_id)
    if troca is None:
        return
    com_a_senha = " e digite a senha da conta" if troca.exige_senha else ""
    _enviar(
        assunto="Confirme o novo e-mail no Club Manager",
        corpo=(
            "Olá.\n\n"
            f"Foi pedido que uma conta do Club Manager passe a usar o endereço {troca.email_novo}. Para "
            f"confirmar, abra o link abaixo{com_a_senha}. Ele vale por 24 horas e só funciona uma vez.\n\n"
            f"{settings.SITE_URL}/confirmar-email/{gerar_token_da_troca(troca.id)}\n\n"
            "Depois da troca, só este endereço recebe os avisos e a recuperação de senha da conta. Se ele "
            "não é seu, ou se você não esperava esta mensagem, não confirme: nada muda."
        ),
        para=troca.email_novo,
    )


def avisar_troca_pedida(troca_id: uuid.UUID) -> None:
    """Ao endereço que ainda vale, sem dizer o novo."""
    troca = _troca_em_aberto(troca_id)
    if troca is None:
        return
    quem = "por quem administra o clube" if troca.exige_senha else "por quem cuida do servidor do clube"
    condicao = " e digitar a senha da sua conta" if troca.exige_senha else ""
    _enviar(
        assunto="Pedido de troca do seu e-mail no Club Manager",
        corpo=(
            "Olá.\n\n"
            f"Foi pedida, {quem}, a troca do e-mail da sua conta no Club Manager. Nada mudou ainda: a troca "
            f"só acontece quando alguém abrir o link enviado ao endereço novo{condicao}.\n\n"
            "Se você não combinou esta troca, não confirme nada, não diga a sua senha a ninguém e procure "
            "logo a administração do clube."
        ),
        para=troca.usuario.email,
    )


def avisar_troca_concluida(troca_id: uuid.UUID) -> None:
    """Ao endereço que deixou de valer. Só depois do envio ele é apagado: se falhar, a rotina repete."""
    troca = TrocaDeEmail.objects.filter(pk=troca_id).exclude(email_anterior="").first()
    if troca is None:
        return
    _enviar(
        assunto="O e-mail da sua conta no Club Manager mudou",
        corpo=(
            "Olá.\n\n"
            "O e-mail da sua conta no Club Manager foi trocado, e este endereço deixou de valer. As sessões "
            "abertas foram encerradas, e os links antigos de senha não funcionam mais.\n\n"
            "Se não foi você, procure logo a administração do clube."
        ),
        para=troca.email_anterior,
    )
    TrocaDeEmail.objects.filter(pk=troca.pk).update(email_anterior="")


def enviar_verificacao(usuario_id: uuid.UUID) -> None:
    usuario = Usuario.objects.filter(pk=usuario_id, situacao=Situacao.AGUARDANDO_VERIFICACAO).first()
    if usuario is None:
        return
    link = f"{settings.SITE_URL}/verificar/{gerar_token_de_verificacao(usuario)}"
    send_mail(
        subject="Confirme seu e-mail no Club Manager",
        message=(
            f"Olá, {usuario.nome}.\n\n"
            "Para concluir o seu cadastro no Club Manager, confirme o seu e-mail abrindo o link abaixo. "
            "Ele vale por 24 horas.\n\n"
            f"{link}\n\n"
            "Se você não pediu este cadastro, ignore esta mensagem."
        ),
        from_email=None,
        recipient_list=[usuario.email],
    )


def enviar_recuperacao(usuario_id: uuid.UUID) -> None:
    from acesso.services.senha import gerar_token_de_recuperacao

    usuario = Usuario.objects.filter(pk=usuario_id, situacao=Situacao.ATIVO).first()
    if usuario is None:
        return
    link = f"{settings.SITE_URL}/redefinir-senha/{gerar_token_de_recuperacao(usuario)}"
    send_mail(
        subject="Redefinição de senha no Club Manager",
        message=(
            f"Olá, {usuario.nome}.\n\n"
            "Recebemos um pedido para redefinir a sua senha no Club Manager. Abra o link abaixo para "
            "escolher uma nova. Ele vale por 1 hora e só funciona uma vez.\n\n"
            f"{link}\n\n"
            "Se não foi você, ignore esta mensagem: a sua senha continua a mesma."
        ),
        from_email=None,
        recipient_list=[usuario.email],
    )
