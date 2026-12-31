"""E-mails transacionais do acesso. São chamados pelas tarefas, depois do commit.

Cada função recebe só um ID e monta o link na hora de enviar: nenhum token passa pela fila. O texto puro e o
HTML saem das mesmas partes, por `kernel.correio` (RF-195).
"""

import uuid
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from acesso.domain.cadastro import verificar_ate
from acesso.models import Situacao, TrocaDeEmail, Usuario
from acesso.services.tokens import gerar_token_da_troca, gerar_token_de_verificacao
from kernel import correio

# Até aqui, dizer "24 horas" ainda é verdade para quem lê.
_LINK_RECENTE = timedelta(minutes=30)


def _enviar_com_link(
    *, para: str, titulo: str, saudacao: str, explicacao: str, caminho: str, botao: str, ressalva: str
) -> None:
    """O link aparece no botão e escrito abaixo dele, porque é do endereço escrito que a explicação fala."""
    link = f"{settings.SITE_URL}{caminho}"
    correio.enviar(
        para=para,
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


def _enviar_aviso(*, para: str, titulo: str, paragrafos: tuple[str, ...]) -> None:
    """Sem botão: o texto só avisa, e um alerta de segurança não deve ensinar a tocar em links."""
    correio.enviar(
        para=para,
        texto="\n\n".join(("Olá.", *paragrafos)),
        carta=correio.Carta(
            titulo=titulo,
            previa=paragrafos[0],
            linhas=(correio.Linha("Olá."), *(correio.Linha(paragrafo) for paragrafo in paragrafos)),
        ),
    )


def avisar_nome_corrigido(usuario_id: uuid.UUID) -> None:
    """Sem nenhum dos nomes: quem corrige escolhe o texto, e ele sairia num e-mail assinado pelo clube."""
    usuario = Usuario.objects.filter(pk=usuario_id, situacao=Situacao.ATIVO).first()
    if usuario is None:
        return
    _enviar_aviso(
        para=usuario.email,
        titulo="Seu nome foi alterado no Club Manager",
        paragrafos=(
            "O nome da sua conta no Club Manager foi alterado por quem administra o clube. O nome novo "
            "aparece também nos registros antigos. O seu nome de usuário não mudou.",
            f"Para conferir como ficou, entre em {settings.SITE_URL} e abra o seu perfil. Se o nome estiver "
            "errado, fale com o administrador do clube.",
        ),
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
    _enviar_com_link(
        para=troca.email_novo,
        titulo="Confirme o novo e-mail no Club Manager",
        saudacao="Olá.",
        explicacao=(
            f"Foi pedido que uma conta do Club Manager passe a usar o endereço {troca.email_novo}. Para "
            f"confirmar, abra o link abaixo{com_a_senha}. Ele vale por 24 horas e só funciona uma vez."
        ),
        caminho=f"/confirmar-email/{gerar_token_da_troca(troca.id)}",
        botao="Confirmar o novo e-mail",
        ressalva=(
            "Depois da troca, só este endereço recebe os avisos e a recuperação de senha da conta. Se ele "
            "não é seu, ou se você não esperava esta mensagem, não confirme: nada muda."
        ),
    )


def avisar_troca_pedida(troca_id: uuid.UUID) -> None:
    """Ao endereço que ainda vale, sem dizer o novo."""
    troca = _troca_em_aberto(troca_id)
    if troca is None:
        return
    quem = "por quem administra o clube" if troca.exige_senha else "por quem cuida do servidor do clube"
    condicao = " e digitar a senha da sua conta" if troca.exige_senha else ""
    _enviar_aviso(
        para=troca.usuario.email,
        titulo="Pedido de troca do seu e-mail no Club Manager",
        paragrafos=(
            f"Foi pedida, {quem}, a troca do e-mail da sua conta no Club Manager. Nada mudou ainda: a troca "
            f"só acontece quando alguém abrir o link enviado ao endereço novo{condicao}.",
            "Se você não combinou esta troca, não confirme nada, não diga a sua senha a ninguém e procure "
            "logo a administração do clube.",
        ),
    )


@transaction.atomic
def avisar_troca_concluida(troca_id: uuid.UUID) -> None:
    """Ao endereço que deixou de valer. Só depois do envio ele é apagado: se falhar, a rotina repete.

    A linha fica travada no envio: a rotina e a nova tentativa, juntas, mandam um aviso só.
    """
    troca = TrocaDeEmail.objects.select_for_update().filter(pk=troca_id).exclude(email_anterior="").first()
    if troca is None:
        return
    _enviar_aviso(
        para=troca.email_anterior,
        titulo="O e-mail da sua conta no Club Manager mudou",
        paragrafos=(
            "O e-mail da sua conta no Club Manager foi trocado, e este endereço deixou de valer. As sessões "
            "abertas foram encerradas, e os links antigos de senha não funcionam mais.",
            "Se não foi você, procure logo a administração do clube.",
        ),
    )
    TrocaDeEmail.objects.filter(pk=troca.pk).update(email_anterior="")


def _prazo_do_link(usuario: Usuario) -> str:
    """No reenvio, quando o link vence de verdade: o prazo conta do cadastro (RN-057)."""
    if timezone.now() - usuario.criado_em < _LINK_RECENTE:
        return "Ele vale por 24 horas."
    return f"Ele vale até {timezone.localtime(verificar_ate(usuario.criado_em)):%d/%m/%Y, às %H:%M}."


def enviar_verificacao(usuario_id: uuid.UUID) -> None:
    usuario = Usuario.objects.filter(pk=usuario_id, situacao=Situacao.AGUARDANDO_VERIFICACAO).first()
    if usuario is None:
        return
    _enviar_com_link(
        para=usuario.email,
        titulo="Confirme seu e-mail no Club Manager",
        saudacao=f"Olá, {usuario.nome}.",
        explicacao=(
            "Para concluir o seu cadastro no Club Manager, confirme o seu e-mail abrindo o link abaixo. "
            f"{_prazo_do_link(usuario)}"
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
        para=usuario.email,
        titulo="Redefinição de senha no Club Manager",
        saudacao=f"Olá, {usuario.nome}.",
        explicacao=(
            "Recebemos um pedido para redefinir a sua senha no Club Manager. Abra o link abaixo para "
            "escolher uma nova. Ele vale por 1 hora e só funciona uma vez."
        ),
        caminho=f"/redefinir-senha/{gerar_token_de_recuperacao(usuario)}",
        botao="Escolher nova senha",
        ressalva="Se não foi você, ignore esta mensagem: a sua senha continua a mesma.",
    )
