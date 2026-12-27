"""E-mails transacionais do acesso. São chamados pelas tarefas, depois do commit.

Cada função recebe só o ID do usuário e monta o link na hora de enviar: nenhum token passa pela fila. O texto
puro e o HTML saem das mesmas partes, por `kernel.correio` (RF-195).
"""

import uuid

from django.conf import settings

from acesso.models import Situacao, Usuario
from acesso.services.tokens import gerar_token_de_verificacao
from kernel import correio


def _enviar_com_link(
    usuario: Usuario, *, titulo: str, explicacao: str, caminho: str, botao: str, ressalva: str
) -> None:
    """O link aparece no botão e escrito abaixo dele, porque é do endereço escrito que a explicação fala."""
    saudacao = f"Olá, {usuario.nome}."
    link = f"{settings.SITE_URL}{caminho}"
    correio.enviar(
        para=usuario.email,
        texto="\n\n".join((saudacao, explicacao, link, ressalva)),
        carta=correio.Carta(
            titulo=titulo,
            previa=explicacao,
            linhas=(correio.Linha(saudacao), correio.Linha(explicacao)),
            url=link,
            botao=botao,
            linhas_finais=(ressalva,),
            mostrar_url=True,
        ),
    )


def enviar_verificacao(usuario_id: uuid.UUID) -> None:
    usuario = Usuario.objects.filter(pk=usuario_id, situacao=Situacao.AGUARDANDO_VERIFICACAO).first()
    if usuario is None:
        return
    _enviar_com_link(
        usuario,
        titulo="Confirme seu e-mail no Club Manager",
        explicacao=(
            "Para concluir o seu cadastro no Club Manager, confirme o seu e-mail abrindo o link abaixo. "
            "Ele vale por 24 horas."
        ),
        caminho=f"/verificar/{gerar_token_de_verificacao(usuario)}",
        botao="Confirmar o e-mail",
        ressalva="Se você não pediu este cadastro, ignore esta mensagem.",
    )


def enviar_recuperacao(usuario_id: uuid.UUID) -> None:
    from acesso.services.senha import gerar_token_de_recuperacao

    usuario = Usuario.objects.filter(pk=usuario_id, situacao=Situacao.ATIVO).first()
    if usuario is None:
        return
    _enviar_com_link(
        usuario,
        titulo="Redefinição de senha no Club Manager",
        explicacao=(
            "Recebemos um pedido para redefinir a sua senha no Club Manager. Abra o link abaixo para "
            "escolher uma nova. Ele vale por 1 hora e só funciona uma vez."
        ),
        caminho=f"/redefinir-senha/{gerar_token_de_recuperacao(usuario)}",
        botao="Escolher nova senha",
        ressalva="Se não foi você, ignore esta mensagem: a sua senha continua a mesma.",
    )
