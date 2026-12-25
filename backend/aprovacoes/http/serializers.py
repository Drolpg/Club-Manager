"""Entrada e saída das rotas. Os campos de saída são declarados: nenhum modelo sai como está (ADR-004)."""

from typing import Any

from drf_spectacular.utils import extend_schema_serializer
from rest_framework import serializers

from aprovacoes.domain.decisores import acoes_do_motivo
from kernel.busca import campo_de_busca


class MotivoSerializer(serializers.Serializer[Any]):
    id = serializers.UUIDField()
    tipo_de_decisao = serializers.CharField()
    texto = serializers.CharField()
    ativo = serializers.BooleanField()
    acoes = serializers.SerializerMethodField()

    def get_acoes(self, obj: Any) -> list[str]:
        return list(
            acoes_do_motivo(
                ativo=bool(obj.ativo),
                ator_admin=bool(self.context.get("ator_admin", False)),
            )
        )


class ConsultaDeMotivosSerializer(serializers.Serializer[Any]):
    tipo_de_decisao = serializers.CharField(required=False, max_length=60)
    todos = serializers.BooleanField(required=False, default=False)


class TextoDoMotivoSerializer(serializers.Serializer[Any]):
    texto = serializers.CharField(min_length=2, max_length=200)


class NovoMotivoSerializer(TextoDoMotivoSerializer):
    tipo_de_decisao = serializers.CharField(max_length=60)


class TipoDeDecisaoSerializer(serializers.Serializer[Any]):
    codigo = serializers.CharField()
    nome = serializers.CharField()


class EnvioSerializer(serializers.Serializer[Any]):
    tipo = serializers.CharField(max_length=80)
    # O formato é do módulo dono; o serviço confere que é um objeto de até 64 KB.
    conteudo = serializers.JSONField()
    aprovador_indicado_id = serializers.UUIDField(required=False, allow_null=True, default=None)


class SolicitacaoSerializer(serializers.Serializer[Any]):
    id = serializers.UUIDField()
    tipo = serializers.CharField()
    situacao = serializers.CharField()
    solicitante_id = serializers.UUIDField()
    aprovador_indicado_id = serializers.UUIDField(allow_null=True)
    numero_da_versao_atual = serializers.IntegerField()
    criada_em = serializers.DateTimeField()
    atualizada_em = serializers.DateTimeField()


class ConteudoSerializer(serializers.Serializer[Any]):
    conteudo = serializers.JSONField()


class ReaberturaSerializer(serializers.Serializer[Any]):
    justificativa = serializers.CharField(max_length=1000)
    conteudo = serializers.JSONField(required=False, default=None)


@extend_schema_serializer(component_name="AprovacoesEdicao")
class EdicaoSerializer(serializers.Serializer[Any]):
    conteudo = serializers.JSONField()
    justificativa = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")


class CancelamentoSerializer(serializers.Serializer[Any]):
    motivo = serializers.CharField(max_length=1000)


class DecisaoSerializer(serializers.Serializer[Any]):
    # A versão que a pessoa leu: a decisão não vale para outra.
    versao = serializers.IntegerField(min_value=1)
    motivo_id = serializers.UUIDField()
    texto = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")


class ContestacaoSerializer(DecisaoSerializer):
    mensagem = serializers.CharField(max_length=1000)
    # Texto, e não número: o valor em dinheiro nunca passa por ponto flutuante. O serviço confere.
    teto_sugerido = serializers.CharField(max_length=20, required=False, allow_null=True, default=None)


# --- consultas ---

_SITUACOES = [
    "EM_ANALISE",
    "RETIRADA",
    "CONTESTADA",
    "RECUSADA",
    "APROVADA",
    "EM_EXECUCAO",
    "ENCERRADA",
    "CANCELADA",
]


def _dinheiro(**extra: Any) -> serializers.DecimalField:
    # Na API, dinheiro é texto com duas casas ("150.00").
    return serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True, **extra)


@extend_schema_serializer(component_name="AprovacoesPessoa")
class PessoaSerializer(serializers.Serializer[Any]):
    id = serializers.UUIDField()
    nome = serializers.CharField()


@extend_schema_serializer(component_name="AprovacoesAcoesGerais")
class AcoesGeraisSerializer(serializers.Serializer[Any]):
    # Os códigos do que o usuário pode ver ou iniciar em aprovações; vazia para quem não vê (ADR-026).
    acoes = serializers.ListField(child=serializers.CharField())


class TipoDeSolicitacaoSerializer(serializers.Serializer[Any]):
    codigo = serializers.CharField()
    nome = serializers.CharField()
    tem_valor = serializers.BooleanField()


class ConsultaDaListaSerializer(serializers.Serializer[Any]):
    tipo = serializers.CharField(required=False, max_length=80)
    situacao = serializers.ChoiceField(choices=_SITUACOES, required=False)
    minhas = serializers.BooleanField(required=False, default=False)
    busca = campo_de_busca()
    antes = serializers.UUIDField(required=False)
    limite = serializers.IntegerField(min_value=1, max_value=50, default=20)


class ItemDaListaSerializer(serializers.Serializer[Any]):
    id = serializers.UUIDField()
    tipo = serializers.CharField()
    tipo_nome = serializers.CharField()
    situacao = serializers.CharField()
    solicitante = PessoaSerializer()
    setor_nome = serializers.CharField(
        allow_null=True, help_text="O setor do pedido na versão atual; nulo no tipo que não tem setor"
    )
    resumo = serializers.CharField()
    valor = _dinheiro(allow_null=True)
    numero_da_versao_atual = serializers.IntegerField()
    aguardando_desde = serializers.DateTimeField()
    parada = serializers.BooleanField(
        help_text="Em análise há 3 dias ou mais, o prazo do lembrete a quem decide; falso fora de análise"
    )
    criada_em = serializers.DateTimeField()
    atualizada_em = serializers.DateTimeField()


@extend_schema_serializer(component_name="AprovacoesPagina")
class PaginaSerializer(serializers.Serializer[Any]):
    itens = ItemDaListaSerializer(many=True)
    tem_mais = serializers.BooleanField()


class DecisaoInfoSerializer(serializers.Serializer[Any]):
    tipo = serializers.CharField()
    aprovador = PessoaSerializer()
    motivo_id = serializers.UUIDField()
    motivo_texto = serializers.CharField()
    texto = serializers.CharField(allow_blank=True)
    mensagem = serializers.CharField(allow_blank=True)
    teto_sugerido = _dinheiro(allow_null=True)
    aprovacao_propria = serializers.BooleanField()
    criada_em = serializers.DateTimeField()


class VersaoInfoSerializer(serializers.Serializer[Any]):
    numero = serializers.IntegerField()
    # O conteúdo é do módulo dono do tipo; o site o mostra como texto.
    conteudo = serializers.JSONField()
    valor = _dinheiro(allow_null=True)
    resumo = serializers.CharField()
    autor = PessoaSerializer()
    justificativa = serializers.CharField(allow_blank=True)
    criada_em = serializers.DateTimeField()
    decisao = DecisaoInfoSerializer(allow_null=True)


@extend_schema_serializer(component_name="AprovacoesDetalhe")
class DetalheSerializer(serializers.Serializer[Any]):
    id = serializers.UUIDField()
    tipo = serializers.CharField()
    tipo_nome = serializers.CharField()
    tem_valor = serializers.BooleanField()
    situacao = serializers.CharField()
    solicitante = PessoaSerializer()
    aprovador_indicado = PessoaSerializer(allow_null=True)
    numero_da_versao_atual = serializers.IntegerField()
    criada_em = serializers.DateTimeField()
    atualizada_em = serializers.DateTimeField()
    versoes = VersaoInfoSerializer(many=True)
    # O que quem pergunta pode fazer agora; o site só mostra estes botões, e a API confere de novo.
    acoes = serializers.ListField(child=serializers.CharField())


@extend_schema_serializer(component_name="AprovacoesHistorico")
class HistoricoSerializer(serializers.Serializer[Any]):
    """Uma ação do histórico. `ator` é nulo para ações do sistema."""

    acao = serializers.CharField()
    ator = PessoaSerializer(allow_null=True)
    justificativa = serializers.CharField(allow_blank=True)
    criado_em = serializers.DateTimeField()
