"""O registro técnico das chaves de idempotência (ADR-030)."""

import uuid

from django.db import models
from django.utils import timezone


class ChaveDeIdempotencia(models.Model):
    """Um envio de criação já atendido: quem mandou, com que chave, o resumo do conteúdo e a resposta.

    Não é dado do clube: vence em 48 horas e é apagado, porque o corpo pode ter dado pessoal. O corpo nunca
    vai para log nem auditoria.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid7, editable=False)
    # Sem chave estrangeira: o `kernel` não conhece `acesso`.
    usuario_id = models.UUIDField()
    chave = models.UUIDField()
    rota = models.CharField(max_length=255)
    resumo = models.CharField(max_length=64)
    # Nulos só até a resposta, dentro da mesma transação; o corpo segue nulo se a rota devolve um segredo.
    codigo = models.PositiveSmallIntegerField(null=True)
    corpo = models.TextField(null=True)  # noqa: DJ001 - nulo ("não guardado") não é o mesmo que vazio
    criada_em = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        constraints = (
            models.UniqueConstraint(fields=["usuario_id", "chave"], name="idempotencia_chave_por_usuario"),
        )

    def __str__(self) -> str:
        return f"{self.rota} em {self.criada_em}"
