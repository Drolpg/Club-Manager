"""Modelos de persistência do módulo `marca` (`AtivoDeMarca` imutável e `ConfiguracaoDeMarca` singleton)."""

import uuid
from typing import Any

from django.core.exceptions import ValidationError
from django.db import models

from marca.domain.ativos import TipoDeAtivo
from marca.domain.cores import (
    COR_ACENTO_PADRAO,
    COR_PRIMARIA_PADRAO,
    COR_SECUNDARIA_PADRAO,
    NOME_PADRAO,
    TEMA_PADRAO,
)


class AtivoDeMarca(models.Model):
    """Arquivo visual imutável enviado para identidade do clube (`RN-014`)."""

    TIPOS = tuple((tipo.value, tipo.value) for tipo in TipoDeAtivo)

    id = models.UUIDField(primary_key=True, default=uuid.uuid7, editable=False)
    tipo = models.CharField(max_length=32, choices=TIPOS)
    chave = models.CharField(max_length=255, unique=True)
    nome_original = models.CharField(max_length=150)
    mime = models.CharField(max_length=32)
    tamanho = models.PositiveIntegerField()
    largura = models.PositiveIntegerField()
    altura = models.PositiveIntegerField()
    sha256 = models.CharField(max_length=64, db_index=True)
    criado_por_id = models.UUIDField(null=True, blank=True)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-criado_em", "-id")

    def __str__(self) -> str:
        return f"{self.tipo}:{self.id}"

    def save(self, *args: Any, **kwargs: Any) -> None:
        if not self._state.adding:
            raise ValidationError("AtivoDeMarca é imutável e não pode ser alterado.")
        super().save(*args, **kwargs)

    def delete(self, *args: Any, **kwargs: Any) -> tuple[int, dict[str, int]]:
        raise ValidationError("AtivoDeMarca é imutável e não pode ser apagado.")


class ConfiguracaoDeMarca(models.Model):
    """Configuração única vigente da identidade visual do clube (singleton)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid7, editable=False)
    singleton = models.BooleanField(default=True, unique=True, editable=False)
    nome_do_clube = models.CharField(max_length=80, default=NOME_PADRAO)
    cor_primaria = models.CharField(max_length=7, default=COR_PRIMARIA_PADRAO)
    cor_secundaria = models.CharField(max_length=7, default=COR_SECUNDARIA_PADRAO)
    cor_acento = models.CharField(max_length=7, default=COR_ACENTO_PADRAO)
    tema_padrao = models.CharField(max_length=16, default=TEMA_PADRAO)

    escudo = models.ForeignKey(
        AtivoDeMarca, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    simbolo_secundario = models.ForeignKey(
        AtivoDeMarca, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    icone_inicio = models.ForeignKey(
        AtivoDeMarca, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    icone_aprovacoes = models.ForeignKey(
        AtivoDeMarca, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    icone_financeiro = models.ForeignKey(
        AtivoDeMarca, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    icone_eventos = models.ForeignKey(
        AtivoDeMarca, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    icone_comunicacao = models.ForeignKey(
        AtivoDeMarca, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    icone_relatorios = models.ForeignKey(
        AtivoDeMarca, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )

    atualizado_por_id = models.UUIDField(null=True, blank=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = (
            models.CheckConstraint(condition=models.Q(singleton=True), name="marca_configuracao_unica"),
        )

    def __str__(self) -> str:
        return self.nome_do_clube

    def delete(self, *args: Any, **kwargs: Any) -> tuple[int, dict[str, int]]:
        raise ValidationError("ConfiguracaoDeMarca não pode ser apagada.")
