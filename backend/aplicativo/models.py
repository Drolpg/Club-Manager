"""As versões do aplicativo publicadas pelo clube. O registro não é editado nem apagado (RN-053)."""

import uuid
from typing import Any

from django.core.exceptions import ValidationError
from django.db import models

from aplicativo.domain.leitura import VERSAO_MAXIMA

NOVIDADES_MAXIMAS = 1000
MOTIVO_MAXIMO = 300

_DA_RETIRADA = ("retirada_por_id", "retirada_em", "motivo_da_retirada")


class VersaoDoAplicativo(models.Model):
    """Um APK conferido. O arquivo se chama `<id>.apk`: nenhum caminho fica no banco."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid7, editable=False)
    # Lidos do arquivo assinado, e nunca digitados (RF-197).
    codigo = models.PositiveIntegerField(unique=True)
    versao = models.CharField(max_length=VERSAO_MAXIMA)
    novidades = models.CharField(max_length=NOVIDADES_MAXIMAS)
    tamanho = models.PositiveIntegerField()
    sha256 = models.CharField(max_length=64)
    publicada_por_id = models.UUIDField()
    publicada_em = models.DateTimeField(auto_now_add=True)
    retirada_por_id = models.UUIDField(null=True, blank=True)
    retirada_em = models.DateTimeField(null=True, blank=True)
    motivo_da_retirada = models.CharField(max_length=MOTIVO_MAXIMO, blank=True, default="")

    class Meta:
        ordering = ("-codigo",)
        constraints = (
            models.CheckConstraint(
                condition=models.Q(
                    retirada_por_id__isnull=True, retirada_em__isnull=True, motivo_da_retirada=""
                )
                | (
                    models.Q(retirada_por_id__isnull=False, retirada_em__isnull=False)
                    & ~models.Q(motivo_da_retirada="")
                ),
                name="aplicativo_retirada_inteira",
            ),
        )

    def __str__(self) -> str:
        return f"{self.versao} ({self.codigo})"

    def save(self, *args: Any, **kwargs: Any) -> None:
        if not self._state.adding and set(kwargs.get("update_fields") or ()) != set(_DA_RETIRADA):
            raise ValidationError("A versão publicada não é editada: só pode ser retirada.")
        super().save(*args, **kwargs)

    def delete(self, *args: Any, **kwargs: Any) -> tuple[int, dict[str, int]]:
        raise ValidationError("A versão publicada não é apagada: retire.")
