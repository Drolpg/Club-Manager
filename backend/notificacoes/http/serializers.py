from typing import Any

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field, extend_schema_serializer
from rest_framework import serializers

from notificacoes.domain.push import TOKEN_MAXIMO, token_valido
from notificacoes.models import Plataforma
from notificacoes.services.consulta import LIMITE_MAXIMO, LIMITE_PADRAO


@extend_schema_field(OpenApiTypes.BOOL)
class _Booleano(serializers.Field[bool, bool, bool, Any]):
    """Só aceita `true` ou `false`. O `BooleanField` do DRF aceitaria "sim", "1" e outros."""

    default_error_messages = {"invalid": "Informe verdadeiro ou falso."}  # noqa: RUF012

    def to_internal_value(self, data: Any) -> bool:
        if not isinstance(data, bool):
            self.fail("invalid")
        return data

    def to_representation(self, value: bool) -> bool:
        return bool(value)


class RegistroDoAparelhoSerializer(serializers.Serializer[Any]):
    token_de_push = serializers.CharField(max_length=TOKEN_MAXIMO, trim_whitespace=False)
    # Só o Android até a distribuição do iPhone (ADR-022).
    plataforma = serializers.ChoiceField(choices=[Plataforma.ANDROID])

    def validate_token_de_push(self, valor: str) -> str:
        if not token_valido(valor):
            raise serializers.ValidationError("Token de push fora do formato.")
        return valor


class ConsultaDaCaixaSerializer(serializers.Serializer[Any]):
    limite = serializers.IntegerField(min_value=1, max_value=LIMITE_MAXIMO, default=LIMITE_PADRAO)
    antes = serializers.UUIDField(required=False)
    nao_lidas = serializers.BooleanField(required=False, default=False)


class ItemSerializer(serializers.Serializer[Any]):
    id = serializers.UUIDField()
    tipo = serializers.CharField()
    pede_acao = serializers.BooleanField()
    titulo = serializers.CharField()
    texto = serializers.CharField()
    item_tipo = serializers.CharField()
    item_id = serializers.UUIDField()
    caminho = serializers.CharField()
    criada_em = serializers.DateTimeField()
    lida_em = serializers.DateTimeField(allow_null=True)


@extend_schema_serializer(component_name="NotificacoesPagina")
class PaginaSerializer(serializers.Serializer[Any]):
    itens = ItemSerializer(many=True)
    tem_mais = serializers.BooleanField()


class ResumoSerializer(serializers.Serializer[Any]):
    nao_lidas = serializers.IntegerField()
    mais_recente_id = serializers.UUIDField(allow_null=True)


class MarcadasSerializer(serializers.Serializer[Any]):
    marcadas = serializers.IntegerField()


class PreferenciasSerializer(serializers.Serializer[Any]):
    aviso_na_tela = serializers.BooleanField()
    email_informativos = serializers.BooleanField()
    push = serializers.BooleanField()


class PreferenciasEntradaSerializer(serializers.Serializer[Any]):
    aviso_na_tela = _Booleano(required=False)
    email_informativos = _Booleano(required=False)
    push = _Booleano(required=False)
