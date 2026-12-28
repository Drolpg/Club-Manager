import uuid
from datetime import datetime
from typing import Any, ClassVar, NoReturn

from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.db import models
from django.db.models.functions import Lower

from acesso.domain import sessao_do_aplicativo
from acesso.domain.anonimizacao import Marcadores
from acesso.domain.convite import SituacaoDoConvite, situacao_do_convite


class Imutavel(Exception):
    """O usuário não é apagado."""


class Situacao(models.TextChoices):
    AGUARDANDO_VERIFICACAO = "AGUARDANDO_VERIFICACAO", "Aguardando verificação"
    ATIVO = "ATIVO", "Ativo"
    INATIVO = "INATIVO", "Inativo"


class UsuarioManager(BaseUserManager["Usuario"]):
    """Gerenciador padrão. As contas são criadas pelos serviços, nunca direto por aqui."""


class Usuario(AbstractBaseUser):
    """Pessoa com conta no sistema. Na etapa 1, todo usuário é um diretor.

    A situação e o papel de admin só mudam pelos métodos abaixo. Cargo e setores não ficam aqui: pertencem ao
    módulo `permissoes` (M3). O sistema não guarda CPF (RN-003).
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid7, editable=False)
    nome = models.CharField(max_length=120)
    # `unique=True` atende à checagem do Django para o campo de login; a unicidade que vale, sem diferenciar
    # maiúsculas, é a da restrição em `Meta`.
    nome_de_usuario = models.CharField(max_length=30, unique=True)
    email = models.EmailField(max_length=254)
    # Opcional: sem número, fica o texto vazio, nunca nulo.
    telefone = models.CharField(max_length=20, blank=True)
    situacao = models.CharField(
        max_length=30, choices=Situacao.choices, default=Situacao.AGUARDANDO_VERIFICACAO
    )
    admin = models.BooleanField(default=False)
    # Identificador da conta Google, gravado no primeiro uso do login social.
    google_sub = models.CharField(max_length=255, null=True, blank=True, unique=True)
    email_verificado_em = models.DateTimeField(null=True, blank=True)
    criado_em = models.DateTimeField(auto_now_add=True)
    anonimizado_em = models.DateTimeField(null=True, blank=True)

    objects: ClassVar[UsuarioManager] = UsuarioManager()

    USERNAME_FIELD = "nome_de_usuario"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS: ClassVar[list[str]] = ["nome", "email", "telefone"]

    class Meta:
        ordering = ("nome", "id")
        constraints = (
            # Únicos sem diferenciar maiúsculas de minúsculas (RN-002).
            models.UniqueConstraint(Lower("nome_de_usuario"), name="usuario_nome_de_usuario_unico"),
            models.UniqueConstraint(Lower("email"), name="usuario_email_unico"),
            models.CheckConstraint(
                condition=models.Q(anonimizado_em__isnull=True)
                | models.Q(situacao=Situacao.INATIVO, admin=False, telefone="", google_sub__isnull=True),
                name="usuario_anonimizado_sem_dado",
            ),
        )

    def __str__(self) -> str:
        return self.nome_de_usuario

    def delete(self, *args: Any, **kwargs: Any) -> NoReturn:
        raise Imutavel("Usuário não pode ser apagado; desative.")

    @property
    def is_active(self) -> bool:  # type: ignore[override]
        """Só usuário ativo autentica; o Django confere isto a cada requisição (ACE-R03)."""
        return self.situacao == Situacao.ATIVO

    def verificar_email(self, agora: datetime) -> None:
        self.email_verificado_em = agora
        if self.situacao == Situacao.AGUARDANDO_VERIFICACAO:
            self.situacao = Situacao.ATIVO

    def desativar(self) -> None:
        self.situacao = Situacao.INATIVO

    def reativar(self) -> None:
        self.situacao = Situacao.ATIVO

    def tornar_admin(self) -> None:
        self.admin = True

    def remover_admin(self) -> None:
        self.admin = False

    def corrigir_nome(self, nome: str) -> None:
        self.nome = nome

    def trocar_email(self, email: str, agora: datetime) -> None:
        """O endereço novo já foi provado pelo link. O vínculo com a conta Google do antigo sai junto."""
        self.email = email
        self.email_verificado_em = agora
        self.google_sub = None

    def anonimizar(self, marcadores: Marcadores, agora: datetime) -> None:
        """Tira tudo o que é da pessoa. Não tem volta: o que havia antes não fica em lugar nenhum."""
        self.nome = marcadores.nome
        self.nome_de_usuario = marcadores.nome_de_usuario
        self.email = marcadores.email
        self.telefone = ""
        self.google_sub = None
        self.last_login = None
        self.admin = False
        self.set_unusable_password()
        self.anonimizado_em = agora


class Convite(models.Model):
    """Link de uso único, válido por 24 horas, pelo qual um diretor se cadastra.

    Não carrega cargo, setor nem e-mail. Só o hash do token é guardado: o token em claro existe apenas na
    resposta de gerar ou regenerar.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid7, editable=False)
    token_hash = models.CharField(max_length=64, unique=True)
    gerado_por = models.ForeignKey(Usuario, on_delete=models.PROTECT, related_name="convites_gerados")
    gerado_em = models.DateTimeField()
    expira_em = models.DateTimeField()
    usado_em = models.DateTimeField(null=True, blank=True)
    # Fica nulo se o cadastro que usou o convite for descartado por falta de verificação; o convite
    # continua usado.
    usado_por = models.ForeignKey(
        Usuario, on_delete=models.SET_NULL, null=True, blank=True, related_name="convites_usados"
    )
    revogado_em = models.DateTimeField(null=True, blank=True)
    # O convite que este substituiu, quando nasceu de uma regeneração.
    substitui = models.ForeignKey("self", on_delete=models.PROTECT, null=True, blank=True, related_name="+")

    class Meta:
        ordering = ("-gerado_em", "-id")

    def __str__(self) -> str:
        return f"Convite {self.id}"

    def situacao(self, agora: datetime) -> SituacaoDoConvite:
        return situacao_do_convite(
            agora=agora, expira_em=self.expira_em, usado_em=self.usado_em, revogado_em=self.revogado_em
        )

    def marcar_usado(self, *, usuario: Usuario, agora: datetime) -> None:
        self.usado_em = agora
        self.usado_por = usuario

    def revogar(self, agora: datetime) -> None:
        self.revogado_em = agora


class SituacaoDaTroca(models.TextChoices):
    PENDENTE = "PENDENTE", "Pendente"
    CONFIRMADA = "CONFIRMADA", "Confirmada"
    CANCELADA = "CANCELADA", "Cancelada"
    VENCIDA = "VENCIDA", "Vencida"


class TrocaDeEmail(models.Model):
    """Pedido de troca do e-mail de uma conta. Nada muda na conta até a confirmação.

    A linha fica como registro, mas não guarda endereço nenhum depois de encerrada e avisada.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid7, editable=False)
    usuario = models.ForeignKey(Usuario, on_delete=models.PROTECT, related_name="trocas_de_email")
    # Nulo só no pedido feito pelo comando do servidor, o único que a confirmação aceita sem a senha.
    pedida_por = models.ForeignKey(Usuario, on_delete=models.PROTECT, null=True, blank=True, related_name="+")
    pedida_em = models.DateTimeField()
    expira_em = models.DateTimeField()
    encerrada_em = models.DateTimeField(null=True, blank=True)
    situacao = models.CharField(
        max_length=10, choices=SituacaoDaTroca.choices, default=SituacaoDaTroca.PENDENTE
    )
    # Só enquanto o pedido está pendente.
    email_novo = models.EmailField(max_length=254, blank=True, default="")
    # Só da confirmação até o envio do aviso ao endereço que deixou de valer.
    email_anterior = models.EmailField(max_length=254, blank=True, default="")

    class Meta:
        ordering = ("-pedida_em", "-id")
        constraints = (
            models.UniqueConstraint(
                fields=["usuario"],
                condition=models.Q(situacao=SituacaoDaTroca.PENDENTE),
                name="troca_de_email_uma_pendente",
            ),
            models.CheckConstraint(
                condition=(models.Q(situacao=SituacaoDaTroca.PENDENTE) & ~models.Q(email_novo=""))
                | (~models.Q(situacao=SituacaoDaTroca.PENDENTE) & models.Q(email_novo="")),
                name="troca_de_email_endereco_so_pendente",
            ),
        )

    def __str__(self) -> str:
        return f"Troca de e-mail {self.id}"

    @property
    def exige_senha(self) -> bool:
        """Só o pedido feito no servidor dispensa a senha da conta (RN-041)."""
        return self.pedida_por_id is not None

    def vale_em(self, agora: datetime) -> bool:
        return self.situacao == SituacaoDaTroca.PENDENTE and agora < self.expira_em

    def encerrar(self, situacao: SituacaoDaTroca, agora: datetime, *, email_anterior: str = "") -> None:
        """O endereço novo sai sempre; o anterior só fica até o aviso da troca concluída ser enviado."""
        self.situacao = situacao
        self.encerrada_em = agora
        self.email_novo = ""
        self.email_anterior = email_anterior


class Plataforma(models.TextChoices):
    ANDROID = "ANDROID", "Android"
    IOS = "IOS", "iOS"


class ModoDeEntrada(models.TextChoices):
    SENHA = "SENHA", "Senha"
    GOOGLE = "GOOGLE", "Google"


class MotivoDoEncerramento(models.TextChoices):
    SAIDA = "SAIDA", "Saída"
    ENCERRADA_PELO_USUARIO = "ENCERRADA_PELO_USUARIO", "Encerrada pelo usuário"
    ENCERRADA_PELO_ADMIN = "ENCERRADA_PELO_ADMIN", "Encerrada pelo admin"
    SENHA_REDEFINIDA = "SENHA_REDEFINIDA", "Senha redefinida"
    USUARIO_DESATIVADO = "USUARIO_DESATIVADO", "Usuário desativado"
    NOVO_LOGIN_NA_INSTALACAO = "NOVO_LOGIN_NA_INSTALACAO", "Novo login na instalação"
    LIMITE_DE_SESSOES = "LIMITE_DE_SESSOES", "Limite de sessões"
    PRAZO_SEM_USO = "PRAZO_SEM_USO", "Prazo sem uso"
    EMAIL_ALTERADO = "EMAIL_ALTERADO", "E-mail alterado"


class SessaoDoAplicativo(models.Model):
    """Acesso de um usuário por uma instalação do app, provado em cada requisição pelo token (ADR-023).

    O banco guarda só o hash do token. A sessão nunca é apagada: encerrar só registra quando e por quê. Só
    muda pelos métodos `encerrar` e `anonimizar`.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid7, editable=False)
    usuario = models.ForeignKey(Usuario, on_delete=models.PROTECT, related_name="sessoes_do_aplicativo")
    token_hash = models.CharField(max_length=64, unique=True)
    instalacao_id = models.UUIDField()
    plataforma = models.CharField(max_length=10, choices=Plataforma.choices)
    # O modelo do aparelho, como o app informa; nunca o nome que o dono deu a ele.
    modelo = models.CharField(max_length=80)
    modo = models.CharField(max_length=10, choices=ModoDeEntrada.choices)
    criada_em = models.DateTimeField()
    ultimo_uso_em = models.DateTimeField()
    encerrada_em = models.DateTimeField(null=True, blank=True)
    motivo_do_encerramento = models.CharField(
        max_length=30, choices=MotivoDoEncerramento.choices, blank=True, default=""
    )

    class Meta:
        ordering = ("-ultimo_uso_em", "id")
        constraints = (
            models.UniqueConstraint(
                fields=["instalacao_id"],
                condition=models.Q(encerrada_em__isnull=True),
                name="sessao_do_aplicativo_uma_ativa_por_instalacao",
            ),
            models.CheckConstraint(
                condition=(models.Q(encerrada_em__isnull=True) & models.Q(motivo_do_encerramento=""))
                | (models.Q(encerrada_em__isnull=False) & ~models.Q(motivo_do_encerramento="")),
                name="sessao_do_aplicativo_encerramento_completo",
            ),
        )
        indexes = (
            models.Index(
                fields=["usuario"],
                condition=models.Q(encerrada_em__isnull=True),
                name="sessao_do_aplicativo_ativas",
            ),
        )

    def __str__(self) -> str:
        return f"Sessão do aplicativo {self.id}"

    def encerrar(self, *, agora: datetime, motivo: MotivoDoEncerramento) -> bool:
        """Registra o encerramento. Devolve `False`, sem mudar nada, se a sessão já estava encerrada."""
        if self.encerrada_em is not None:
            return False
        self.encerrada_em = agora
        self.motivo_do_encerramento = motivo
        return True

    def anonimizar(self) -> None:
        """O ID novo não liga mais a sessão ao aparelho, nem às outras sessões da mesma pessoa."""
        self.modelo = "Aparelho removido"
        self.instalacao_id = uuid.uuid4()

    def vale_em(self, agora: datetime) -> bool:
        return sessao_do_aplicativo.vale(
            agora=agora, ultimo_uso_em=self.ultimo_uso_em, encerrada_em=self.encerrada_em
        )
