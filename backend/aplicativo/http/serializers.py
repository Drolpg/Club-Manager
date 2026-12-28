"""Entrada e saída HTTP do módulo `aplicativo`."""

from typing import Any

from drf_spectacular.utils import extend_schema_serializer
from rest_framework import serializers

from aplicativo.domain.leitura import VERSAO_MAXIMA
from aplicativo.models import MOTIVO_MAXIMO, NOVIDADES_MAXIMAS

_CODIGO_MAXIMO = 2**31 - 1


class ConsultaDaVersaoAtualSerializer(serializers.Serializer[Any]):
    codigo = serializers.IntegerField(
        min_value=0,
        max_value=_CODIGO_MAXIMO,
        required=False,
        help_text="O código do aplicativo instalado. Sem ele, `atualizar` é sempre falso.",
    )


class ConsultaDasVersoesSerializer(serializers.Serializer[Any]):
    limite = serializers.IntegerField(min_value=1, max_value=50, default=20, required=False)
    antes = serializers.IntegerField(
        min_value=1,
        max_value=_CODIGO_MAXIMO,
        required=False,
        help_text="O código da última versão recebida, para a página seguinte.",
    )


class PublicarVersaoSerializer(serializers.Serializer[Any]):
    arquivo = serializers.FileField(help_text="O APK assinado, de até 60 MB.")
    novidades = serializers.CharField(max_length=NOVIDADES_MAXIMAS)


class RetirarVersaoSerializer(serializers.Serializer[Any]):
    motivo = serializers.CharField(max_length=MOTIVO_MAXIMO)


@extend_schema_serializer(component_name="VersaoDoAplicativo")
class VersaoSerializer(serializers.Serializer[Any]):
    """O que qualquer pessoa que entrou vê da versão oferecida."""

    id = serializers.UUIDField()
    versao = serializers.CharField(max_length=VERSAO_MAXIMA)
    codigo = serializers.IntegerField()
    novidades = serializers.CharField()
    tamanho = serializers.IntegerField(help_text="Em bytes.")
    publicada_em = serializers.DateTimeField()
    arquivo_url = serializers.CharField(help_text="O caminho do arquivo neste mesmo endereço.")


@extend_schema_serializer(component_name="VersaoAtualDoAplicativo")
class VersaoAtualSerializer(serializers.Serializer[Any]):
    versao = VersaoSerializer(allow_null=True)
    atualizar = serializers.BooleanField()


@extend_schema_serializer(component_name="VersaoDoAplicativoParaAdmin")
class VersaoParaAdminSerializer(serializers.Serializer[Any]):
    id = serializers.UUIDField()
    versao = serializers.CharField(max_length=VERSAO_MAXIMA)
    codigo = serializers.IntegerField()
    novidades = serializers.CharField()
    tamanho = serializers.IntegerField(help_text="Em bytes.")
    sha256 = serializers.CharField()
    atual = serializers.BooleanField(help_text="Se é a versão oferecida agora.")
    arquivo_no_servidor = serializers.BooleanField(
        help_text="Falso depois de restaurar uma cópia noutra máquina: basta reenviar o mesmo arquivo."
    )
    publicada_por = serializers.CharField()
    publicada_em = serializers.DateTimeField()
    retirada_por = serializers.CharField(allow_null=True)
    retirada_em = serializers.DateTimeField(allow_null=True)
    motivo_da_retirada = serializers.CharField(allow_blank=True)


@extend_schema_serializer(component_name="VersoesDoAplicativo")
class PaginaDeVersoesSerializer(serializers.Serializer[Any]):
    itens = VersaoParaAdminSerializer(many=True)
    tem_mais = serializers.BooleanField()


class AlvoDoLinkSerializer(serializers.Serializer[Any]):
    namespace = serializers.CharField()
    package_name = serializers.CharField()
    sha256_cert_fingerprints = serializers.ListField(child=serializers.CharField())


class LinkDoAppSerializer(serializers.Serializer[Any]):
    """O formato é do Android (Digital Asset Links), e não do sistema."""

    relation = serializers.ListField(child=serializers.CharField())
    target = AlvoDoLinkSerializer()
