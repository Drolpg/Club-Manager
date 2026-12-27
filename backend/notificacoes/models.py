import uuid
from datetime import datetime
from typing import Any, NoReturn

from django.db import models
from django.db.models import Q


class NotificacaoImutavel(Exception):
    """Uma notificação é um registro: o conteúdo não muda e ela nunca é apagada (NOT-R05).

    A única exceção é o texto que cita um nome trocado, em `services/retirada.py` (RN-042).
    """


class SituacaoDoEmail(models.TextChoices):
    PENDENTE = "PENDENTE", "Pendente"
    ENVIADO = "ENVIADO", "Enviado"
    # O destinatário desligou os e-mails informativos, ou deixou de estar ativo antes do envio.
    DISPENSADO = "DISPENSADO", "Dispensado"
    FALHOU = "FALHOU", "Falhou"


# O que nunca muda depois de criada. Só `lida_em` e o resultado do envio ganham valor.
_CONTEUDO = (
    "destinatario_id",
    "tipo",
    "pede_acao",
    "titulo",
    "texto",
    "item_tipo",
    "item_id",
    "caminho",
    "chave",
    "destaques",
)


class Notificacao(models.Model):
    """O registro de que um usuário foi avisado de algo (RN-009).

    O destinatário é de outro módulo, então a referência é por ID, sem chave estrangeira. A `chave` identifica
    o fato e, com o destinatário, é única: é o que impede a notificação duplicada (NOT-R02).
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid7, editable=False)
    destinatario_id = models.UUIDField()
    tipo = models.CharField(max_length=80)
    # Copiada do tipo no momento da criação: mudar o tipo depois não reescreve o que já foi avisado.
    pede_acao = models.BooleanField()
    titulo = models.CharField(max_length=120)
    texto = models.CharField(max_length=500)
    item_tipo = models.CharField(max_length=60)
    item_id = models.UUIDField()
    caminho = models.CharField(max_length=200)
    chave = models.CharField(max_length=120)
    # O valor e o vencimento que o texto já diz, em pares de rótulo e valor, para o e-mail (RF-195).
    # O padrão fica também no banco: a versão anterior do código, que não a conhece, continua gravando.
    destaques = models.JSONField(default=list, db_default=[], blank=True)
    criada_em = models.DateTimeField(auto_now_add=True)
    lida_em = models.DateTimeField(null=True, blank=True)
    email_situacao = models.CharField(max_length=10, choices=SituacaoDoEmail.choices)
    email_enviado_em = models.DateTimeField(null=True, blank=True)
    email_tentativas = models.PositiveSmallIntegerField(default=0)

    class Meta:
        constraints = (
            models.UniqueConstraint(
                fields=["destinatario_id", "chave"], name="notificacao_por_destinatario_e_chave"
            ),
        )
        indexes = (
            models.Index(fields=["destinatario_id", "criada_em"], name="notificacao_da_caixa"),
            models.Index(
                fields=["destinatario_id"],
                condition=Q(lida_em__isnull=True),
                name="notificacao_nao_lida",
            ),
        )

    def __str__(self) -> str:
        return f"{self.tipo} para {self.destinatario_id}"

    def save(self, *args: Any, **kwargs: Any) -> None:
        if not self._state.adding:
            self._conferir_que_nada_imutavel_mudou(kwargs.get("update_fields"))
        super().save(*args, **kwargs)

    def delete(self, *args: Any, **kwargs: Any) -> NoReturn:
        raise NotificacaoImutavel("Notificação não pode ser apagada.")

    def marcar_lida(self, agora: datetime) -> None:
        """Preenche `lida_em` na primeira leitura; as seguintes não mudam a data (NOT-R04)."""
        if self.lida_em is None:
            self.lida_em = agora

    def _conferir_que_nada_imutavel_mudou(self, update_fields: Any) -> None:
        # Só os campos que seriam gravados contam: um valor trocado só na memória não vai para o banco.
        gravados = set(update_fields) if update_fields is not None else None
        campos = [c for c in (*_CONTEUDO, "lida_em") if gravados is None or c in gravados]
        gravada = Notificacao.objects.filter(pk=self.pk).values(*campos).first()
        if gravada is None:
            return
        for campo in campos:
            antes, agora = gravada[campo], getattr(self, campo)
            if campo == "lida_em":
                if antes is not None and antes != agora:
                    raise NotificacaoImutavel("A data da primeira leitura não muda.")
            elif antes != agora:
                raise NotificacaoImutavel(f"O campo {campo!r} da notificação não pode ser alterado.")


class PreferenciaDeAlerta(models.Model):
    """Como o usuário quer ser alertado. Nenhuma chave desliga o registro (RN-009).

    A linha é criada quando o usuário altera algo; sem linha, valem os padrões (todos ligados). O `push`
    desliga todo push, inclusive o do que pede ação; o e-mail do que pede ação continua (RF-159).
    """

    usuario_id = models.UUIDField(primary_key=True)
    aviso_na_tela = models.BooleanField(default=True)
    email_informativos = models.BooleanField(default=True)
    push = models.BooleanField(default=True)

    def __str__(self) -> str:
        return f"Preferências de {self.usuario_id}"


class RegistroDePushPermanente(Exception):
    """Aparelho e envio de push nunca são apagados: desativar e registrar a situação, não apagar (RN-014)."""


class Plataforma(models.TextChoices):
    # Só o Android até a distribuição do iPhone (ADR-022).
    ANDROID = "ANDROID", "Android"


class MotivoDaDesativacao(models.TextChoices):
    SESSAO_ENCERRADA = "SESSAO_ENCERRADA", "Sessão encerrada"
    SESSAO_SEM_VALIDADE = "SESSAO_SEM_VALIDADE", "Sessão sem validade"
    TOKEN_EM_OUTRO_REGISTRO = "TOKEN_EM_OUTRO_REGISTRO", "Token em outro registro"
    TOKEN_SUBSTITUIDO = "TOKEN_SUBSTITUIDO", "Token substituído"
    TOKEN_RECUSADO = "TOKEN_RECUSADO", "Token recusado"


class SituacaoDoPush(models.TextChoices):
    PENDENTE = "PENDENTE", "Pendente"
    ENVIADO = "ENVIADO", "Enviado"
    DISPENSADO = "DISPENSADO", "Dispensado"
    FALHOU = "FALHOU", "Falhou"


class MotivoDoPush(models.TextChoices):
    PUSH_DESLIGADO = "PUSH_DESLIGADO", "Push desligado"
    PROVEDOR_NAO_CONFIGURADO = "PROVEDOR_NAO_CONFIGURADO", "Provedor não configurado"
    DESTINATARIO_INATIVO = "DESTINATARIO_INATIVO", "Destinatário inativo"
    APARELHO_INATIVO = "APARELHO_INATIVO", "Aparelho inativo"
    SESSAO_SEM_VALIDADE = "SESSAO_SEM_VALIDADE", "Sessão sem validade"
    TENTATIVAS_ESGOTADAS = "TENTATIVAS_ESGOTADAS", "Tentativas esgotadas"
    TOKEN_RECUSADO = "TOKEN_RECUSADO", "Token recusado"
    FORA_DO_PRAZO = "FORA_DO_PRAZO", "Fora do prazo"


_ATIVO = Q(desativado_em__isnull=True)


class AparelhoDePushQuerySet(models.QuerySet["AparelhoDePush"]):
    def ativos(self) -> AparelhoDePushQuerySet:
        return self.filter(_ATIVO)

    def desativar(self, *, agora: datetime, motivo: str) -> int:
        """Desativa os ativos do conjunto num `UPDATE` só: data, motivo e o token apagado (RF-161)."""
        return self.filter(_ATIVO).update(desativado_em=agora, motivo_da_desativacao=motivo, token_de_push="")


class AparelhoDePush(models.Model):
    """O registro que liga um token de push a uma sessão do aplicativo (ADR-024; RN-029).

    O usuário e a sessão são de `acesso`: referência por ID, sem chave estrangeira. O token só fica enquanto o
    aparelho está ativo; ao desativar, ele é apagado e a linha fica, com a data e o motivo.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid7, editable=False)
    usuario_id = models.UUIDField()
    sessao_id = models.UUIDField()
    token_de_push = models.CharField(max_length=1024, blank=True)
    plataforma = models.CharField(max_length=10, choices=Plataforma.choices)
    registrado_em = models.DateTimeField()
    desativado_em = models.DateTimeField(null=True, blank=True)
    motivo_da_desativacao = models.CharField(max_length=30, choices=MotivoDaDesativacao.choices, blank=True)

    objects = AparelhoDePushQuerySet.as_manager()

    class Meta:
        constraints = (
            models.UniqueConstraint(
                fields=["token_de_push"], condition=_ATIVO, name="aparelho_de_push_token_unico_entre_ativos"
            ),
            models.UniqueConstraint(
                fields=["sessao_id"], condition=_ATIVO, name="aparelho_de_push_um_ativo_por_sessao"
            ),
            models.CheckConstraint(
                condition=(Q(desativado_em__isnull=True, motivo_da_desativacao="") & ~Q(token_de_push=""))
                | Q(desativado_em__isnull=False, token_de_push="") & ~Q(motivo_da_desativacao=""),
                name="aparelho_de_push_situacao_coerente",
            ),
        )
        indexes = (
            models.Index(fields=["usuario_id"], condition=_ATIVO, name="aparelho_push_ativos_usuario"),
        )

    def __str__(self) -> str:
        return f"Aparelho de push {self.id}"

    def delete(self, *args: Any, **kwargs: Any) -> NoReturn:
        raise RegistroDePushPermanente("Aparelho de push não pode ser apagado.")

    def desativar(self, *, agora: datetime, motivo: str) -> bool:
        """Desativa e apaga o token. Desativar de novo não muda nada e devolve False."""
        if self.desativado_em is not None:
            return False
        self.desativado_em = agora
        self.motivo_da_desativacao = motivo
        self.token_de_push = ""
        return True


class EnvioDePush(models.Model):
    """A tentativa de entregar uma notificação a um aparelho de push, com a situação e o motivo (ADR-024)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid7, editable=False)
    notificacao = models.ForeignKey(Notificacao, on_delete=models.PROTECT, related_name="envios_de_push")
    aparelho = models.ForeignKey(AparelhoDePush, on_delete=models.PROTECT, related_name="envios")
    situacao = models.CharField(max_length=10, choices=SituacaoDoPush.choices)
    motivo = models.CharField(max_length=30, choices=MotivoDoPush.choices, blank=True)
    tentativas = models.PositiveSmallIntegerField(default=0)
    criado_em = models.DateTimeField()
    enviado_em = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = (
            models.UniqueConstraint(fields=["notificacao", "aparelho"], name="envio_de_push_um_por_aparelho"),
            models.CheckConstraint(
                condition=Q(situacao__in=["PENDENTE", "ENVIADO"], motivo="")
                | Q(situacao__in=["DISPENSADO", "FALHOU"]) & ~Q(motivo=""),
                name="envio_de_push_motivo_coerente",
            ),
        )
        indexes = (
            models.Index(
                fields=["criado_em"], condition=Q(situacao="PENDENTE"), name="envio_de_push_pendentes"
            ),
        )

    def __str__(self) -> str:
        return f"Envio de push {self.id}"

    def delete(self, *args: Any, **kwargs: Any) -> NoReturn:
        raise RegistroDePushPermanente("Envio de push não pode ser apagado.")

    def marcar_enviado(self, agora: datetime) -> bool:
        """O provedor aceitou. Só sai de `PENDENTE`; devolve False se já tinha saído."""
        if self.situacao != SituacaoDoPush.PENDENTE:
            return False
        self.situacao = SituacaoDoPush.ENVIADO
        self.enviado_em = agora
        return True

    def dispensar(self, motivo: str) -> bool:
        return self._encerrar(SituacaoDoPush.DISPENSADO, motivo)

    def falhar(self, motivo: str) -> bool:
        return self._encerrar(SituacaoDoPush.FALHOU, motivo)

    def _encerrar(self, situacao: str, motivo: str) -> bool:
        if self.situacao != SituacaoDoPush.PENDENTE:
            return False
        self.situacao = situacao
        self.motivo = motivo
        return True
