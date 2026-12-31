"""Rotas do perfil e do dashboard (`/api/v1/relatorios/...`). Só leitura e sem regra de negócio (ADR-004).

A classe de permissão exige só a sessão ativa; quem pode ver e a auditoria são do serviço. A ordem é sessão
(401) → quem pode ver (403) → entrada (400) → existência (404).
"""

import uuid
from typing import Any

from django.http import HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, PolymorphicProxySerializer, extend_schema
from rest_framework.exceptions import NotAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from kernel.anexos import resposta_anexo
from kernel.contrato import erros_da_rota, resposta_de_arquivo
from kernel.idempotencia import idempotente
from relatorios import tipos
from relatorios.domain import parametros
from relatorios.domain.pedido import SituacaoDoPedido, acoes_do_pedido
from relatorios.http.permissoes import UsuarioAtivo
from relatorios.http.serializers import (
    DashboardBasicoSerializer,
    DashboardCompletoSerializer,
    PaginaDeCobrancasSerializer,
    PaginaDeEventosSerializer,
    PaginaDePedidosSerializer,
    PedidoDeRelatorioSerializer,
    PedirRelatorioSerializer,
    PerfilSerializer,
    RelatorioNaTelaSerializer,
    TipoDeRelatorioSerializer,
)
from relatorios.models import PedidoDeRelatorio
from relatorios.services import dashboard, download, em_tela, pedidos, perfil

_PARAMETROS = [
    OpenApiParameter("antes", OpenApiTypes.UUID, description="ID do último item da página anterior"),
    OpenApiParameter("limite", OpenApiTypes.INT, description="De 1 a 50; padrão 10"),
]


def _ator_id(request: Request) -> uuid.UUID:
    raw_id = getattr(request.user, "id", None)
    if raw_id is None:
        raise NotAuthenticated
    return uuid.UUID(str(raw_id))


def _pagina(request: Request) -> dict[str, Any]:
    """Cursor e limite da consulta. O que não se lê vira valor que o serviço recusa, depois do 403."""
    dados: dict[str, Any] = {}
    bruto = request.query_params.get("limite")
    if bruto is not None:
        try:
            dados["limite"] = int(bruto)
        except ValueError:
            dados["limite"] = 0
    antes = request.query_params.get("antes")
    if antes is not None:
        try:
            dados["antes"] = uuid.UUID(antes)
        except ValueError:
            dados["antes"] = uuid.UUID(int=0)
    return dados


def _perfil(ator_id: uuid.UUID, alvo_id: uuid.UUID) -> Response:
    corpo = dict(PerfilSerializer(perfil.perfil(ator_id, alvo_id)).data)
    if corpo.get("notificacoes") is None:
        corpo.pop("notificacoes", None)
    return Response(corpo)


class MeuPerfilView(APIView):
    permission_classes = (UsuarioAtivo,)

    @extend_schema(
        operation_id="relatorios_meu_perfil", summary="O próprio perfil", responses=PerfilSerializer
    )
    def get(self, request: Request) -> Response:
        ator_id = _ator_id(request)
        return _perfil(ator_id, ator_id)


class PerfilView(APIView):
    permission_classes = (UsuarioAtivo,)

    @extend_schema(summary="O perfil do dono ou, para o admin, de outro usuário", responses=PerfilSerializer)
    def get(self, request: Request, usuario_id: uuid.UUID) -> Response:
        return _perfil(_ator_id(request), usuario_id)


class MinhasCobrancasView(APIView):
    permission_classes = (UsuarioAtivo,)

    @extend_schema(
        operation_id="relatorios_minhas_cobrancas",
        summary="Próxima página das próprias cobranças",
        parameters=_PARAMETROS,
        responses={200: PaginaDeCobrancasSerializer, **erros_da_rota(404)},
    )
    def get(self, request: Request) -> Response:
        ator_id = _ator_id(request)
        pagina = perfil.cobrancas(ator_id, ator_id, **_pagina(request))
        return Response(PaginaDeCobrancasSerializer(pagina).data)


class CobrancasDoUsuarioView(APIView):
    permission_classes = (UsuarioAtivo,)

    @extend_schema(
        summary="Página das cobranças de um usuário",
        parameters=_PARAMETROS,
        responses=PaginaDeCobrancasSerializer,
    )
    def get(self, request: Request, usuario_id: uuid.UUID) -> Response:
        pagina = perfil.cobrancas(_ator_id(request), usuario_id, **_pagina(request))
        return Response(PaginaDeCobrancasSerializer(pagina).data)


class MeusEventosView(APIView):
    permission_classes = (UsuarioAtivo,)

    @extend_schema(
        operation_id="relatorios_meus_eventos",
        summary="Próxima página dos próprios eventos",
        parameters=_PARAMETROS,
        responses={200: PaginaDeEventosSerializer, **erros_da_rota(404)},
    )
    def get(self, request: Request) -> Response:
        ator_id = _ator_id(request)
        pagina = perfil.eventos(ator_id, ator_id, **_pagina(request))
        return Response(PaginaDeEventosSerializer(pagina).data)


class EventosDoUsuarioView(APIView):
    permission_classes = (UsuarioAtivo,)

    @extend_schema(
        summary="Página dos eventos de um usuário",
        parameters=_PARAMETROS,
        responses=PaginaDeEventosSerializer,
    )
    def get(self, request: Request, usuario_id: uuid.UUID) -> Response:
        pagina = perfil.eventos(_ator_id(request), usuario_id, **_pagina(request))
        return Response(PaginaDeEventosSerializer(pagina).data)


def _mes(dia: Any) -> str:
    return f"{dia.year:04d}-{dia.month:02d}"


def _dashboard(resultado: dashboard.DashboardCompleto | dashboard.DashboardBasico) -> dict[str, Any]:
    if isinstance(resultado, dashboard.DashboardBasico):
        basico = {
            "tipo": "BASICO",
            "classificacao_pendente": True,
            "minhas_cobrancas": resultado.minhas_cobrancas,
            "notificacoes_nao_lidas": resultado.notificacoes_nao_lidas,
        }
        return dict(DashboardBasicoSerializer(basico).data)
    completo = {
        "tipo": "COMPLETO",
        "mes": _mes(resultado.mes),
        "meses": {"de": _mes(resultado.primeiro_mes), "ate": _mes(resultado.ultimo_mes)},
        "do_mes": resultado.do_mes,
        "hoje": resultado.hoje,
        "proximos_eventos": resultado.proximos_eventos,
        "ultimos_comunicados": resultado.ultimos_comunicados,
        "minhas_cobrancas": resultado.minhas_cobrancas,
    }
    return dict(DashboardCompletoSerializer(completo).data)


class DashboardView(APIView):
    """O completo para quem lê os dados de gestão; o básico para o ativo sem cargo (RF-102, RF-103)."""

    permission_classes = (UsuarioAtivo,)

    @extend_schema(
        summary="O dashboard: completo ou básico, conforme quem pede",
        parameters=[OpenApiParameter("mes", OpenApiTypes.STR, description="AAAA-MM; padrão, o corrente")],
        responses=PolymorphicProxySerializer(
            component_name="Dashboard",
            serializers={
                "COMPLETO": DashboardCompletoSerializer,
                "BASICO": DashboardBasicoSerializer,
            },
            resource_type_field_name="tipo",
        ),
    )
    def get(self, request: Request) -> Response:
        return Response(_dashboard(dashboard.dashboard(_ator_id(request), request.query_params.get("mes"))))


# Relatórios em PDF e CSV ---------------------------------------------------------------------------------

_FORMAS_DOS_PARAMETROS: dict[Any, str] = {
    parametros.periodo: "PERIODO",
    parametros.periodo_com_pendentes: "PERIODO_E_PENDENTES",
    parametros.meses: "MESES",
    parametros.nenhum: "NENHUM",
}
_PARAMETROS_DOS_PEDIDOS = [
    OpenApiParameter("antes", OpenApiTypes.UUID, description="ID do último pedido da página anterior"),
    OpenApiParameter("limite", OpenApiTypes.INT, description="De 1 a 50; padrão 20"),
]


def _tipo(tipo: tipos.TipoDeRelatorio) -> dict[str, Any]:
    return {
        "codigo": tipo.codigo,
        "nome": tipo.nome,
        "formatos": [formato.value for formato in tipo.formatos],
        "parametros": _FORMAS_DOS_PARAMETROS.get(tipo.validar_parametros, "OUTRO"),
        "em_tela": tipo.em_tela,
    }


def _pedido(pedido: PedidoDeRelatorio, codigos_permitidos: frozenset[str]) -> dict[str, Any]:
    esta_disponivel = pedidos.disponivel(pedido)
    acoes = acoes_do_pedido(
        SituacaoDoPedido(pedido.situacao),
        disponivel=esta_disponivel,
        pode_gerar=pedido.tipo in codigos_permitidos,
    )
    dados = {
        "id": pedido.id,
        "tipo": pedido.tipo,
        "tipo_nome": pedidos.nome_do_tipo(pedido.tipo),
        "formato": pedido.formato,
        "parametros": pedido.parametros,
        "situacao": pedido.situacao,
        "pedido_em": pedido.pedido_em,
        "concluido_em": pedido.concluido_em,
        "expira_em": pedido.expira_em,
        "disponivel": esta_disponivel,
        "codigo_da_falha": pedido.codigo_da_falha,
        "acoes": [acao.value for acao in acoes],
    }
    return dict(PedidoDeRelatorioSerializer(dados).data)


class TiposDeRelatorioView(APIView):
    """Os tipos que quem pede pode gerar; o diretor sem cargo só vê "Meus dados"."""

    permission_classes = (UsuarioAtivo,)

    @extend_schema(
        summary="Os tipos de relatório que o usuário pode gerar",
        responses=TipoDeRelatorioSerializer(many=True),
    )
    def get(self, request: Request) -> Response:
        ator_id = _ator_id(request)
        return Response([_tipo(tipo) for tipo in tipos.disponiveis_para(ator_id)])


def _inteiro(texto: str | None) -> int | None:
    """O que não se lê vira um valor que o serviço recusa, depois do 403."""
    if texto is None:
        return None
    try:
        return int(texto)
    except ValueError:
        return -1


class RelatorioNaTelaView(APIView):
    """O relatório na hora, sem pedido, fila nem arquivo (RF-205, ADR-036)."""

    permission_classes = (UsuarioAtivo,)

    @extend_schema(
        operation_id="relatorios_em_tela",
        summary="Ver um relatório na tela",
        description=(
            "Os mesmos números do arquivo, sem formatação. Os parâmetros são os do tipo, como no pedido, com "
            "período de até 12 meses. Cada tabela traz até 100 linhas: com `tabela` e `a_partir_de`, vem só "
            "a parte seguinte dela. Não grava nada."
        ),
        parameters=[
            OpenApiParameter("tipo", OpenApiTypes.STR, required=True, description="O código do tipo"),
            OpenApiParameter("mes", OpenApiTypes.STR, description="AAAA-MM, no lugar de `de` e `ate`"),
            OpenApiParameter("de", OpenApiTypes.STR, description="AAAA-MM-DD, ou AAAA-MM em MESES"),
            OpenApiParameter("ate", OpenApiTypes.STR, description="AAAA-MM-DD, ou AAAA-MM em MESES"),
            OpenApiParameter("so_pendentes", OpenApiTypes.BOOL, description="Só em PERIODO_E_PENDENTES"),
            OpenApiParameter("tabela", OpenApiTypes.INT, description="A `posicao` de uma tabela"),
            OpenApiParameter("a_partir_de", OpenApiTypes.INT, description="A primeira linha, com `tabela`"),
        ],
        responses=RelatorioNaTelaSerializer,
    )
    def get(self, request: Request) -> Response:
        consulta: dict[str, Any] = dict(request.query_params.items())
        tipo = consulta.pop("tipo", "")
        parte = {campo: _inteiro(consulta.pop(campo, None)) for campo in ("tabela", "a_partir_de")}
        if consulta.get("so_pendentes") in ("true", "false"):
            consulta["so_pendentes"] = consulta["so_pendentes"] == "true"
        relatorio = em_tela.ver(_ator_id(request), tipo=tipo, parametros=consulta, **parte)
        return Response(RelatorioNaTelaSerializer(relatorio).data)


class PedidosDeRelatorioView(APIView):
    """Pedir um relatório (202, a geração é em segundo plano) e listar os próprios pedidos."""

    permission_classes = (UsuarioAtivo,)

    @extend_schema(
        operation_id="relatorios_pedidos_listar",
        summary="Os próprios pedidos, mais novos primeiro",
        parameters=_PARAMETROS_DOS_PEDIDOS,
        responses={200: PaginaDePedidosSerializer, **erros_da_rota(404)},
    )
    def get(self, request: Request) -> Response:
        ator_id = _ator_id(request)
        consulta = _pagina(request)
        pagina = pedidos.listar(
            ator_id,
            antes=consulta.get("antes"),
            limite=consulta.get("limite", pedidos.LIMITE_PADRAO),
        )
        codigos = pedidos.codigos_que_pode_gerar(ator_id)
        return Response({"itens": [_pedido(p, codigos) for p in pagina.itens], "tem_mais": pagina.tem_mais})

    @extend_schema(
        summary="Pedir um relatório",
        request=PedirRelatorioSerializer,
        responses={202: PedidoDeRelatorioSerializer},
    )
    @idempotente
    def post(self, request: Request) -> Response:
        ator_id = _ator_id(request)
        entrada = PedirRelatorioSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        pedido = pedidos.pedir(ator_id, **entrada.validated_data)
        codigos = pedidos.codigos_que_pode_gerar(ator_id)
        return Response(_pedido(pedido, codigos), status=202)


class PedidoDeRelatorioView(APIView):
    permission_classes = (UsuarioAtivo,)

    @extend_schema(summary="O próprio pedido", responses=PedidoDeRelatorioSerializer)
    def get(self, request: Request, pedido_id: uuid.UUID) -> Response:
        ator_id = _ator_id(request)
        pedido = pedidos.obter(ator_id, pedido_id)
        codigos = pedidos.codigos_que_pode_gerar(ator_id)
        return Response(_pedido(pedido, codigos))


class RepetirPedidoView(APIView):
    """Cria um pedido novo com tipo, formato e parâmetros de um pedido do próprio usuário (RF-168)."""

    permission_classes = (UsuarioAtivo,)

    @extend_schema(
        summary="Repetir um pedido de relatório",
        request=None,
        responses={202: PedidoDeRelatorioSerializer, **erros_da_rota(400)},
    )
    @idempotente
    def post(self, request: Request, pedido_id: uuid.UUID) -> Response:
        ator_id = _ator_id(request)
        pedido = pedidos.repetir(ator_id, pedido_id)
        codigos = pedidos.codigos_que_pode_gerar(ator_id)
        return Response(_pedido(pedido, codigos), status=202)


class ArquivoDoRelatorioView(APIView):
    """O arquivo pronto, só de quem pediu, com `attachment`, `nosniff` e `private, no-store` (CA-09)."""

    permission_classes = (UsuarioAtivo,)

    @extend_schema(
        summary="Baixar o arquivo do relatório",
        responses={
            **resposta_de_arquivo("application/pdf", "text/csv", "application/zip"),
            **erros_da_rota(409),
        },
    )
    def get(self, request: Request, pedido_id: uuid.UUID) -> HttpResponse:
        arquivo = download.baixar(_ator_id(request), pedido_id)
        return resposta_anexo(
            chave=arquivo.chave,
            nome=arquivo.nome,
            mime=arquivo.mime,
            rotulo="relatório",
            disposicao="attachment",
        )
