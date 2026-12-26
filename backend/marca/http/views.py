"""Views HTTP finas do módulo `marca` (`/api/v1/marca/`)."""

import uuid
from typing import Any

from django.http import HttpResponse
from django.urls import reverse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import NotAuthenticated
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from kernel.contrato import erros_da_rota
from kernel.idempotencia import idempotente
from marca.domain.ativos import validar_tipo_de_ativo
from marca.http.permissions import PodeGerenciarMarca
from marca.http.serializers import (
    AtivoUploadSaidaSerializer,
    AtualizarMarcaEntradaSerializer,
    MarcaAcoesGeraisSerializer,
    MarcaConfiguracaoSaidaSerializer,
    RegistroHistoricoMarcaSerializer,
    RestaurarMarcaEntradaSerializer,
    UploadAtivoEntradaSerializer,
)
from marca.services import autorizacao
from marca.services.ativos import carregar_ativo_para_entrega, validar_e_salvar_ativo
from marca.services.configuracao import (
    NAO_INFORMADO,
    MarcaPublica,
    atualizar_configuracao,
    historico_da_marca,
    obter_configuracao_vigente,
    restaurar_padrao,
)


def _ator_id(request: Request) -> uuid.UUID:
    raw_id = getattr(request.user, "id", None)
    if raw_id is None:
        raise NotAuthenticated
    return uuid.UUID(str(raw_id))


def _url_ativo(ativo_id: uuid.UUID | None) -> str | None:
    if ativo_id is None:
        return None
    return reverse("marca-ativo-arquivo", kwargs={"ativo_id": ativo_id})


def _payload_marca(marca: MarcaPublica) -> dict[str, Any]:
    return {
        "nome_do_clube": marca.nome_do_clube,
        "cor_primaria": marca.cor_primaria,
        "cor_secundaria": marca.cor_secundaria,
        "cor_acento": marca.cor_acento,
        "tema_padrao": marca.tema_padrao,
        "escudo_url": _url_ativo(marca.escudo_ativo_id),
        "simbolo_secundario_url": _url_ativo(marca.simbolo_secundario_ativo_id),
        "icones": {slot: _url_ativo(aid) for slot, aid in marca.icones_ativos_ids.items()},
        "temas": marca.temas,
        "avisos_contraste": list(marca.avisos_contraste),
    }


class MarcaConfiguracaoView(APIView):
    """Leitura pública da identidade vigente e atualização protegida por `marca.gerenciar`."""

    def get_permissions(self) -> list[BasePermission]:
        return [AllowAny()] if self.request.method == "GET" else [PodeGerenciarMarca()]

    @extend_schema(
        summary="Consulta pública da identidade visual vigente e temas derivados",
        responses=MarcaConfiguracaoSaidaSerializer,
    )
    def get(self, request: Request) -> Response:
        marca = obter_configuracao_vigente()
        return Response(MarcaConfiguracaoSaidaSerializer(_payload_marca(marca)).data)

    @extend_schema(
        summary="Atualiza nome, cores, tema padrão e vínculos de ativos da marca",
        request=AtualizarMarcaEntradaSerializer,
        responses=MarcaConfiguracaoSaidaSerializer,
    )
    def put(self, request: Request) -> Response:
        entrada = AtualizarMarcaEntradaSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        dados = dict(entrada.validated_data)

        marca = atualizar_configuracao(
            ator_id=_ator_id(request),
            nome_do_clube=dados["nome_do_clube"],
            cor_primaria=dados["cor_primaria"],
            cor_secundaria=dados["cor_secundaria"],
            cor_acento=dados["cor_acento"],
            tema_padrao=dados["tema_padrao"],
            escudo_id=dados.get("escudo_id", NAO_INFORMADO),
            simbolo_secundario_id=dados.get("simbolo_secundario_id", NAO_INFORMADO),
            icones_ids=dados.get("icones", NAO_INFORMADO),
        )
        return Response(MarcaConfiguracaoSaidaSerializer(_payload_marca(marca)).data)


class MarcaAtivosUploadView(APIView):
    """Envio autenticado e validado de ativos PNG/WebP."""

    permission_classes = (PodeGerenciarMarca,)
    parser_classes = (MultiPartParser, FormParser)

    @extend_schema(
        summary="Envia imagem PNG ou WebP para um slot de marca",
        request=UploadAtivoEntradaSerializer,
        responses={201: AtivoUploadSaidaSerializer, **erros_da_rota(415)},
    )
    @idempotente
    def post(self, request: Request) -> Response:
        entrada = UploadAtivoEntradaSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        dados = dict(entrada.validated_data)
        ativo = validar_e_salvar_ativo(
            dados["arquivo"],
            tipo=validar_tipo_de_ativo(dados["tipo"]),
            ator_id=_ator_id(request),
        )
        saida = {
            "id": ativo.id,
            "tipo": ativo.tipo,
            "mime": ativo.mime,
            "largura": ativo.largura,
            "altura": ativo.altura,
            "tamanho": ativo.tamanho,
            "url": _url_ativo(ativo.id),
        }
        return Response(AtivoUploadSaidaSerializer(saida).data, status=status.HTTP_201_CREATED)


class MarcaAtivoEntregaView(APIView):
    """Entrega pública controlada dos ativos atualmente vinculados à configuração vigente."""

    permission_classes = (AllowAny,)

    @extend_schema(
        summary="Entrega binária segura de ativo de marca atualmente vinculado",
        responses={(200, "image/png"): OpenApiTypes.BINARY, (200, "image/webp"): OpenApiTypes.BINARY},
    )
    def get(self, request: Request, ativo_id: uuid.UUID) -> HttpResponse:
        ativo, conteudo = carregar_ativo_para_entrega(ativo_id)
        resposta = HttpResponse(conteudo, content_type=ativo.mime)
        resposta["X-Content-Type-Options"] = "nosniff"
        resposta["Content-Security-Policy"] = "default-src 'none'; sandbox"
        resposta["Cache-Control"] = "public, max-age=300"
        return resposta


class MarcaRestaurarView(APIView):
    """Restauração da identidade visual ao padrão neutro."""

    permission_classes = (PodeGerenciarMarca,)

    @extend_schema(
        summary="Restaura o padrão neutro e desvincula ativos sem apagá-los",
        request=RestaurarMarcaEntradaSerializer,
        responses=MarcaConfiguracaoSaidaSerializer,
    )
    def post(self, request: Request) -> Response:
        entrada = RestaurarMarcaEntradaSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        dados = dict(entrada.validated_data)
        marca = restaurar_padrao(ator_id=_ator_id(request), justificativa=dados.get("justificativa", ""))
        return Response(MarcaConfiguracaoSaidaSerializer(_payload_marca(marca)).data)


class MarcaHistoricoView(APIView):
    """Histórico de auditoria da configuração e dos ativos de marca enviados."""

    permission_classes = (PodeGerenciarMarca,)

    @extend_schema(
        summary="Lista o histórico de alterações e uploads da marca",
        responses=RegistroHistoricoMarcaSerializer(many=True),
    )
    def get(self, request: Request) -> Response:
        registros = historico_da_marca(ator_id=_ator_id(request))
        return Response(RegistroHistoricoMarcaSerializer(registros, many=True).data)


class MarcaAcoesGeraisView(APIView):
    """O que o usuário pode administrar em `marca` agora (RF-169, ADR-026)."""

    permission_classes = (IsAuthenticated,)

    @extend_schema(
        operation_id="marca_acoes_gerais",
        summary="Lista as ações gerais disponíveis no módulo de marca",
        description=(
            "O que quem pergunta pode administrar no módulo de marca agora (`gerenciar_marca`). "
            "Quem não pode gerenciar a marca recebe a lista vazia, e não 403. Cada operação "
            "continua conferida na própria rota e no serviço."
        ),
        responses=MarcaAcoesGeraisSerializer,
    )
    def get(self, request: Request) -> Response:
        acoes = autorizacao.acoes_gerais(_ator_id(request))
        return Response(MarcaAcoesGeraisSerializer({"acoes": acoes}).data)
