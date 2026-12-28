"""Serializers explícitos de entrada e saída para `/api/v1/marca/` (ADR-004)."""

from typing import Any

from drf_spectacular.extensions import OpenApiSerializerExtension
from drf_spectacular.utils import Direction, extend_schema_serializer
from rest_framework import serializers

from marca.domain.ativos import TipoDeAtivo


@extend_schema_serializer(component_name="MarcaAcoesGerais")
class MarcaAcoesGeraisSerializer(serializers.Serializer[Any]):
    acoes = serializers.ListField(child=serializers.CharField())


class AvisoDeContrasteSerializer(serializers.Serializer[Any]):
    tema = serializers.CharField()
    papel = serializers.CharField()
    cor_original = serializers.CharField()
    cor_ajustada = serializers.CharField()
    contraste = serializers.FloatField()


class EstiloDoClubeSerializer(serializers.Serializer[Any]):
    """O estilo ativo que qualquer pessoa lê: sem autor, datas nem avisos de quem administra."""

    id = serializers.UUIDField()
    nome = serializers.CharField()
    base = serializers.CharField()
    cor = serializers.CharField()
    tokens = serializers.DictField(child=serializers.CharField())
    marca_no_destaque = serializers.CharField()


class EstiloDaGestaoSerializer(EstiloDoClubeSerializer):
    """O estilo como quem administra a marca o vê, ativo ou não."""

    ativo = serializers.BooleanField()
    sinal_parecido = serializers.CharField(allow_null=True)


class PreviaDoEstiloSerializer(serializers.Serializer[Any]):
    tokens = serializers.DictField(child=serializers.CharField())
    marca_no_destaque = serializers.CharField()
    cor_ajustada = serializers.CharField(allow_null=True)
    sinal_parecido = serializers.CharField(allow_null=True)


class ConsultaPreviaDoEstiloSerializer(serializers.Serializer[Any]):
    base = serializers.CharField(allow_blank=True, max_length=32)
    cor = serializers.CharField(allow_blank=True, max_length=32)


class EstiloEntradaSerializer(serializers.Serializer[Any]):
    # Sem aparar: uma quebra de linha na ponta sumiria antes de o serviço poder recusá-la.
    nome = serializers.CharField(allow_blank=True, max_length=120, trim_whitespace=False)
    base = serializers.CharField(allow_blank=True, max_length=32)
    cor = serializers.CharField(allow_blank=True, max_length=32)


class MarcaConfiguracaoSaidaSerializer(serializers.Serializer[Any]):
    nome_do_clube = serializers.CharField()
    cor_primaria = serializers.CharField()
    cor_secundaria = serializers.CharField()
    cor_acento = serializers.CharField()
    tema_padrao = serializers.CharField()
    escudo_url = serializers.CharField(allow_null=True)
    simbolo_secundario_url = serializers.CharField(allow_null=True)
    icones = serializers.DictField(child=serializers.CharField(allow_null=True))
    temas = serializers.DictField(child=serializers.DictField(child=serializers.CharField()))
    avisos_contraste = AvisoDeContrasteSerializer(many=True)
    estilos = EstiloDoClubeSerializer(many=True)


class AtualizarMarcaEntradaSerializer(serializers.Serializer[Any]):
    nome_do_clube = serializers.CharField(allow_blank=True, max_length=120)
    cor_primaria = serializers.CharField(allow_blank=True, max_length=32)
    cor_secundaria = serializers.CharField(allow_blank=True, max_length=32)
    cor_acento = serializers.CharField(allow_blank=True, max_length=32)
    tema_padrao = serializers.CharField(allow_blank=True, max_length=32)
    escudo_id = serializers.UUIDField(required=False, allow_null=True)
    simbolo_secundario_id = serializers.UUIDField(required=False, allow_null=True)
    icones = serializers.DictField(
        child=serializers.UUIDField(allow_null=True),
        required=False,
    )


class UploadAtivoEntradaSerializer(serializers.Serializer[Any]):
    tipo = serializers.ChoiceField(choices=[t.value for t in TipoDeAtivo])
    arquivo = serializers.FileField()


class AtivoUploadSaidaSerializer(serializers.Serializer[Any]):
    id = serializers.UUIDField()
    tipo = serializers.CharField()
    mime = serializers.CharField()
    largura = serializers.IntegerField()
    altura = serializers.IntegerField()
    tamanho = serializers.IntegerField()
    url = serializers.CharField()


class RestaurarMarcaEntradaSerializer(serializers.Serializer[Any]):
    justificativa = serializers.CharField(required=False, allow_blank=True, default="", max_length=500)


@extend_schema_serializer(component_name="MarcaAtor")
class _AtorSerializer(serializers.Serializer[Any]):
    id = serializers.UUIDField()
    nome = serializers.CharField()


class RegistroHistoricoMarcaSerializer(serializers.Serializer[Any]):
    """Uma ação do histórico da marca. `ator` é nulo para ações do sistema."""

    ator_id = serializers.UUIDField(allow_null=True)
    ator = _AtorSerializer(allow_null=True)
    acao = serializers.CharField()
    item_tipo = serializers.CharField()
    item_id = serializers.UUIDField()
    justificativa = serializers.CharField()
    dados = serializers.DictField()
    criado_em = serializers.DateTimeField()


class ConsultaDoHistoricoSerializer(serializers.Serializer[Any]):
    limite = serializers.IntegerField(min_value=1, max_value=50, required=False)
    antes = serializers.UUIDField(required=False)


@extend_schema_serializer(component_name="RegistroDaPaginaDaMarca")
class RegistroDaPaginaSerializer(RegistroHistoricoMarcaSerializer):
    """O mesmo registro, com o ID que serve de `antes` para a página seguinte."""

    id = serializers.UUIDField()


@extend_schema_serializer(component_name="HistoricoDaMarca")
class PaginaDoHistoricoSerializer(serializers.Serializer[Any]):
    itens = RegistroDaPaginaSerializer(many=True)
    tem_mais = serializers.BooleanField()


# O `__init_subclass__` das extensões do drf-spectacular não tem tipo.
class EsquemaDoHistorico(OpenApiSerializerExtension):  # type: ignore[no-untyped-call]
    """No contrato, a página ou, para quem não manda `limite` nem `antes`, a lista inteira de antes dela."""

    target_class = "marca.http.serializers.PaginaDoHistoricoSerializer"

    def map_serializer(self, auto_schema: Any, direction: Direction) -> dict[str, Any]:
        pagina: dict[str, Any] = auto_schema._map_serializer(self.target, direction, bypass_extensions=True)
        registro = auto_schema.resolve_serializer(RegistroHistoricoMarcaSerializer, direction)
        # `properties` só vale para o objeto, e `items`, só para a lista.
        return {**pagina, "type": ["object", "array"], "items": registro.ref}
