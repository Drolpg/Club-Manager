"""Criação e administração de usuários."""

import uuid
from datetime import datetime

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.utils import timezone

from acesso import public
from acesso.domain.identificacao import (
    email_sem_letra_parecida,
    nome_de_usuario_valido,
    nome_so_com_o_que_aparece,
    normalizar_email,
    normalizar_nome,
    normalizar_telefone,
    telefone_valido,
)
from acesso.models import MotivoDoEncerramento, Situacao, SituacaoDaTroca, TrocaDeEmail, Usuario
from acesso.services import sessao as sessao_do_site
from acesso.services import sessao_do_aplicativo
from acesso.services.autorizacao import exigir_admin, travar_admin_e_usuarios
from auditoria import public as auditoria
from kernel import events, rate_limit
from kernel.busca import contem
from kernel.errors import BusinessError

_NOME_MAXIMO = 120
_UMA_HORA = 60 * 60


def campo_invalido(campo: str, mensagem: str) -> BusinessError:
    return BusinessError(
        "VALIDATION_ERROR", "Os dados enviados são inválidos.", status=400, details={campo: [mensagem]}
    )


def nao_encontrado() -> BusinessError:
    return BusinessError("NOT_FOUND", "Usuário não encontrado.", status=404)


def motivo_do_email(email: str) -> str | None:
    """Por que um e-mail, já normalizado, não pode entrar numa conta; `None` se pode."""
    if not email_sem_letra_parecida(email):
        return (
            "Use um e-mail sem acento e sem letra de outro alfabeto. Domínio internacional, que também "
            "aparece como “xn--”, não é aceito."
        )
    try:
        validate_email(email)
    except ValidationError:
        return "Informe um e-mail válido."
    return None


def motivo_do_nome(nome: str) -> str | None:
    """Por que um nome, já normalizado, não pode ser gravado; `None` se pode."""
    if not nome:
        return "Informe o nome."
    if not nome_so_com_o_que_aparece(nome):
        return "O nome tem caracteres que não aparecem na tela. Apague e digite de novo, sem colar."
    if len(nome) > _NOME_MAXIMO:
        return f"Use até {_NOME_MAXIMO} caracteres."
    return None


def validar_dados(*, nome: str, nome_de_usuario: str, email: str, telefone: str, senha: str) -> None:
    """Confere formato e política de senha. Levanta `VALIDATION_ERROR` apontando cada campo."""
    erros: dict[str, list[str]] = {}
    if motivo := motivo_do_nome(nome):
        erros["nome"] = [motivo]
    if not nome_de_usuario_valido(nome_de_usuario):
        erros["nome_de_usuario"] = [
            "Use de 3 a 30 caracteres: letras sem acento, números, ponto, hífen ou sublinhado."
        ]
    if motivo := motivo_do_email(email):
        erros["email"] = [motivo]
    if telefone and not telefone_valido(telefone):
        erros["telefone"] = ["Informe um telefone com 8 a 15 dígitos."]
    try:
        # O validador compara a senha com os dados do usuário, para recusar senhas parecidas com eles.
        validate_password(senha, user=Usuario(nome=nome, nome_de_usuario=nome_de_usuario, email=email))
    except ValidationError as erro:
        erros["senha"] = list(erro.messages)
    if erros:
        raise BusinessError("VALIDATION_ERROR", "Os dados enviados são inválidos.", status=400, details=erros)


def criar_usuario(
    *,
    nome: str,
    nome_de_usuario: str,
    email: str,
    telefone: str,
    senha: str,
    situacao: Situacao,
    admin: bool = False,
    google_sub: str | None = None,
) -> Usuario:
    """Cria a conta depois de validar os dados e a unicidade. Chame dentro de uma transação."""
    nome = normalizar_nome(nome)
    email = normalizar_email(email)
    telefone = normalizar_telefone(telefone)
    nome_de_usuario = nome_de_usuario.strip()
    validar_dados(nome=nome, nome_de_usuario=nome_de_usuario, email=email, telefone=telefone, senha=senha)

    if Usuario.objects.filter(nome_de_usuario__iexact=nome_de_usuario).exists():
        raise BusinessError("NOME_DE_USUARIO_EM_USO", "Este nome de usuário já está em uso.", status=409)
    if Usuario.objects.filter(email__iexact=email).exists():
        raise BusinessError("EMAIL_EM_USO", "Este e-mail já está em uso.", status=409)

    usuario = Usuario(
        nome=nome,
        nome_de_usuario=nome_de_usuario,
        email=email,
        telefone=telefone,
        situacao=situacao,
        admin=admin,
        google_sub=google_sub,
    )
    if situacao == Situacao.ATIVO:
        usuario.email_verificado_em = timezone.now()
    usuario.set_password(senha)
    try:
        # O savepoint mantém a transação de fora utilizável se dois cadastros disputarem o mesmo nome.
        with transaction.atomic():
            usuario.save()
    except IntegrityError as erro:
        if "email" in str(erro):
            raise BusinessError("EMAIL_EM_USO", "Este e-mail já está em uso.", status=409) from erro
        raise BusinessError(
            "NOME_DE_USUARIO_EM_USO", "Este nome de usuário já está em uso.", status=409
        ) from erro
    return usuario


@transaction.atomic
def criar_admin(*, nome: str, nome_de_usuario: str, email: str, telefone: str, senha: str) -> Usuario:
    """Cria um admin ativo, com o e-mail já verificado. Usado só pelo comando do servidor (RF-014)."""
    usuario = criar_usuario(
        nome=nome,
        nome_de_usuario=nome_de_usuario,
        email=email,
        telefone=telefone,
        senha=senha,
        situacao=Situacao.ATIVO,
        admin=True,
    )
    auditoria.registrar(
        ator_id=None, acao="ADMIN_CRIADO_POR_COMANDO", item_tipo="usuario", item_id=usuario.id
    )
    return usuario


@transaction.atomic
def alterar_telefone(*, ator: Usuario, telefone: str) -> Usuario:
    """O próprio usuário troca ou apaga o próprio telefone (RF-143). A auditoria não leva o número."""
    if not ator.is_active:
        raise BusinessError("PERMISSION_DENIED", "Você não tem permissão para fazer isso.", status=403)
    novo = normalizar_telefone(telefone)
    if novo and not telefone_valido(novo):
        raise campo_invalido("telefone", "Informe um telefone com 8 a 15 dígitos.")
    usuario = Usuario.objects.select_for_update().get(pk=ator.pk)
    if usuario.telefone != novo:
        usuario.telefone = novo
        usuario.save(update_fields=["telefone"])
        auditoria.registrar(
            ator_id=usuario.id, acao="TELEFONE_ALTERADO", item_tipo="usuario", item_id=usuario.id
        )
    return usuario


def listar(*, ator: Usuario, busca: str | None = None, situacao: str | None = None) -> list[Usuario]:
    """Todos, por nome. A busca olha só o que a lista mostra: o telefone fica de fora."""
    exigir_admin(ator)
    usuarios = Usuario.objects.all()
    if situacao:
        usuarios = usuarios.filter(situacao=situacao)
    if busca:
        usuarios = usuarios.filter(contem(busca, "nome", "nome_de_usuario", "email"))
    return list(usuarios)


def travar_alvo(ator: Usuario, usuario_id: uuid.UUID) -> Usuario:
    """O alvo travado, com o ator conferido antes e depois da trava. A conta anonimizada não muda mais."""
    exigir_admin(ator)
    usuario = travar_admin_e_usuarios(ator.id, usuario_id).get(usuario_id)
    if usuario is None:
        raise nao_encontrado()
    recusar_anonimizada(usuario)
    return usuario


def recusar_anonimizada(alvo: Usuario) -> None:
    if alvo.anonimizado_em is not None:
        raise BusinessError(
            "CONTA_ANONIMIZADA", "Esta conta foi anonimizada e não pode mais ser alterada.", status=409
        )


def impedir_em_si_mesmo(ator: Usuario, alvo: Usuario) -> None:
    # Com isto e o ator conferido depois da trava, sempre existe ao menos um admin ativo (RN-024, ACE-R04).
    if ator.id == alvo.id:
        raise BusinessError("NAO_PODE_ALTERAR_A_SI_MESMO", "Esta ação precisa ser feita por outro admin.")


def exigir_situacao(alvo: Usuario, situacao: Situacao, codigo: str, mensagem: str) -> None:
    if alvo.situacao != situacao:
        raise BusinessError(codigo, mensagem)


def limitar_por_hora(*contagens: tuple[str, str, int]) -> None:
    """Recusa o que o admin pede quando um dos limites da última hora passa."""
    if not rate_limit.allow(contagens, window=_UMA_HORA):
        raise BusinessError(
            "MUITAS_TENTATIVAS", "Muitos pedidos na última hora. Espere para pedir de novo.", status=429
        )


def _auditar(ator_id: uuid.UUID | None, alvo: Usuario, acao: str) -> None:
    auditoria.registrar(ator_id=ator_id, acao=acao, item_tipo="usuario", item_id=alvo.id)


def cancelar_troca_pendente(usuario_id: uuid.UUID, agora: datetime) -> None:
    """Derruba o link de troca de e-mail em aberto. Chame com a conta travada."""
    troca = (
        TrocaDeEmail.objects.select_for_update()
        .filter(usuario_id=usuario_id, situacao=SituacaoDaTroca.PENDENTE)
        .first()
    )
    if troca is not None:
        troca.encerrar(SituacaoDaTroca.CANCELADA, agora)
        troca.save(update_fields=["situacao", "encerrada_em", "email_novo", "email_anterior"])


@transaction.atomic
def desativar(*, ator: Usuario, usuario_id: uuid.UUID) -> Usuario:
    """Tira o acesso na hora: a sessão é conferida a cada requisição e só usuário ativo é reconhecido."""
    alvo = travar_alvo(ator, usuario_id)
    impedir_em_si_mesmo(ator, alvo)
    exigir_situacao(alvo, Situacao.ATIVO, "USUARIO_NAO_ESTA_ATIVO", "Só usuário ativo pode ser desativado.")
    aplicar_desativacao(alvo, ator_id=ator.id)
    return alvo


def aplicar_desativacao(alvo: Usuario, *, ator_id: uuid.UUID | None) -> None:
    """Desativa a conta já travada. Sem ator só ao restaurar uma cópia de segurança."""
    alvo.desativar()
    alvo.save(update_fields=["situacao"])
    _auditar(ator_id, alvo, "USUARIO_DESATIVADO")
    cancelar_troca_pendente(alvo.id, timezone.now())
    sessao_do_site.encerrar_todas_do_site(alvo.id)
    # O `is_active` já barra o token; o encerramento explícito deixa o registro e avisa o aparelho (RF-153).
    sessao_do_aplicativo.encerrar_todas(
        usuario_id=alvo.id, motivo=MotivoDoEncerramento.USUARIO_DESATIVADO, ator_id=ator_id
    )
    events.publish(public.UsuarioDesativado(usuario_id=alvo.id, desativado_em=timezone.now()))


@transaction.atomic
def reativar(*, ator: Usuario, usuario_id: uuid.UUID) -> Usuario:
    alvo = travar_alvo(ator, usuario_id)
    exigir_situacao(
        alvo, Situacao.INATIVO, "USUARIO_NAO_ESTA_INATIVO", "Só usuário inativo pode ser reativado."
    )
    alvo.reativar()
    alvo.save(update_fields=["situacao"])
    _auditar(ator.id, alvo, "USUARIO_REATIVADO")
    return alvo


@transaction.atomic
def tornar_admin(*, ator: Usuario, usuario_id: uuid.UUID) -> Usuario:
    alvo = travar_alvo(ator, usuario_id)
    exigir_situacao(alvo, Situacao.ATIVO, "USUARIO_NAO_ESTA_ATIVO", "Só usuário ativo pode virar admin.")
    if alvo.admin:
        raise BusinessError("USUARIO_JA_E_ADMIN", "Este usuário já é admin.")
    alvo.tornar_admin()
    alvo.save(update_fields=["admin"])
    _auditar(ator.id, alvo, "PAPEL_DE_ADMIN_DADO")
    events.publish(public.PapelDeAdminAlterado(usuario_id=alvo.id, admin=True))
    return alvo


@transaction.atomic
def remover_admin(*, ator: Usuario, usuario_id: uuid.UUID) -> Usuario:
    alvo = travar_alvo(ator, usuario_id)
    impedir_em_si_mesmo(ator, alvo)
    if not alvo.admin:
        raise BusinessError("USUARIO_NAO_E_ADMIN", "Este usuário não é admin.")
    alvo.remover_admin()
    alvo.save(update_fields=["admin"])
    _auditar(ator.id, alvo, "PAPEL_DE_ADMIN_REMOVIDO")
    events.publish(public.PapelDeAdminAlterado(usuario_id=alvo.id, admin=False))
    return alvo
