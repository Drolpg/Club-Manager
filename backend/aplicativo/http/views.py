"""Views HTTP finas do módulo `aplicativo` (`/api/v1/aplicativo/`)."""

import uuid
from collections.abc import Sequence
from typing import Any

from django.conf import settings
from django.http import HttpResponse, JsonResponse
from django.urls import reverse
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import NotAuthenticated
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from acesso import public as acesso
from aplicativo.domain.impressao import com_dois_pontos
from aplicativo.erros import erro
from aplicativo.http.permissoes import EhAdmin
from aplicativo.http.serializers import (
    ConsultaDasVersoesSerializer,
    ConsultaDaVersaoAtualSerializer,
    LinkDoAppSerializer,
    PaginaDeVersoesSerializer,
    PublicarVersaoSerializer,
    RetirarVersaoSerializer,
    VersaoAtualSerializer,
    VersaoParaAdminSerializer,
)
from aplicativo.models import VersaoDoAplicativo
from aplicativo.services import versoes
from aplicativo.services.conferencia import PACOTE
from kernel.contrato import erros_da_rota, resposta_de_arquivo
from kernel.idempotencia import idempotente

_TIPO_DO_APK = "application/vnd.android.package-archive"


def _ator_id(request: Request) -> uuid.UUID:
    raw_id = getattr(request.user, "id", None)
    if raw_id is None:
        raise NotAuthenticated
    return uuid.UUID(str(raw_id))


def _para_quem_entrou(versao: VersaoDoAplicativo) -> dict[str, Any]:
    return {
        "id": versao.id,
        "versao": versao.versao,
        "codigo": versao.codigo,
        "novidades": versao.novidades,
        "tamanho": versao.tamanho,
        "publicada_em": versao.publicada_em,
        "arquivo_url": reverse("aplicativo-arquivo", kwargs={"versao_id": versao.id}),
    }


def _para_admin(itens: Sequence[VersaoDoAplicativo]) -> list[dict[str, Any]]:
    oferecida = versoes.atual()
    quem = acesso.usuarios_por_ids(
        pessoa for item in itens for pessoa in (item.publicada_por_id, item.retirada_por_id) if pessoa
    )

    def nome(pessoa: uuid.UUID | None) -> str | None:
        return quem[pessoa].nome if pessoa in quem else None

    return [
        {
            "id": item.id,
            "versao": item.versao,
            "codigo": item.codigo,
            "novidades": item.novidades,
            "tamanho": item.tamanho,
            "sha256": item.sha256,
            "atual": item == oferecida,
            "arquivo_no_servidor": versoes.no_servidor(item),
            "publicada_por": nome(item.publicada_por_id) or "",
            "publicada_em": item.publicada_em,
            "retirada_por": nome(item.retirada_por_id),
            "retirada_em": item.retirada_em,
            "motivo_da_retirada": item.motivo_da_retirada,
        }
        for item in itens
    ]


class VersaoAtualView(APIView):
    """A versão oferecida e se quem pergunta tem uma mais antiga (RN-055)."""

    permission_classes = (IsAuthenticated,)

    @extend_schema(
        operation_id="aplicativo_versao_atual",
        summary="Consulta a versão do aplicativo oferecida agora",
        description=(
            "`versao` é nula se não há nenhuma para baixar. `atualizar` só é verdadeiro se `codigo` vier e "
            "for menor que o da versão oferecida: quem decide é o servidor, e não o aplicativo."
        ),
        parameters=[ConsultaDaVersaoAtualSerializer],
        responses=VersaoAtualSerializer,
    )
    def get(self, request: Request) -> Response:
        consulta = ConsultaDaVersaoAtualSerializer(data=request.query_params)
        consulta.is_valid(raise_exception=True)
        instalado: int | None = consulta.validated_data.get("codigo")
        versao = versoes.atual()
        saida = {
            "versao": _para_quem_entrou(versao) if versao else None,
            "atualizar": versao is not None and instalado is not None and instalado < versao.codigo,
        }
        return Response(VersaoAtualSerializer(saida).data)


class VersoesView(APIView):
    """As versões publicadas, para o administrador, e a publicação de outra."""

    permission_classes = (EhAdmin,)
    parser_classes = (MultiPartParser, FormParser)

    @extend_schema(
        operation_id="aplicativo_versoes",
        summary="Lista as versões do aplicativo, da mais nova para a mais antiga",
        description="Inclusive as retiradas. `limite` vai de 1 a 50, e sem ele são 20 por vez.",
        parameters=[ConsultaDasVersoesSerializer],
        responses=PaginaDeVersoesSerializer,
    )
    def get(self, request: Request) -> Response:
        consulta = ConsultaDasVersoesSerializer(data=request.query_params)
        consulta.is_valid(raise_exception=True)
        pagina = versoes.listar(_ator_id(request), **consulta.validated_data)
        saida = {"itens": _para_admin(pagina.itens), "tem_mais": pagina.tem_mais}
        return Response(PaginaDeVersoesSerializer(saida).data)

    @extend_schema(
        operation_id="aplicativo_publicar",
        summary="Publica uma versão do aplicativo",
        description=(
            "O servidor confere a assinatura do arquivo inteiro e lê dele o pacote, a versão e o código; "
            "nada disso é digitado. Recusas: `ASSINATURA_DO_APLICATIVO_INVALIDA`, `APLICATIVO_INVALIDO`, "
            "`APLICATIVO_DE_OUTRO_ENDERECO` e `PUBLICACAO_DO_APLICATIVO_DESLIGADA` (422) e "
            "`VERSAO_DO_APLICATIVO_ANTIGA` (409). Acima de 60 MB, o proxy recusa antes, com 413."
        ),
        request=PublicarVersaoSerializer,
        responses={201: VersaoParaAdminSerializer, **erros_da_rota(415)},
    )
    @idempotente
    def post(self, request: Request) -> Response:
        entrada = PublicarVersaoSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        versao = versoes.publicar(ator_id=_ator_id(request), **entrada.validated_data)
        [saida] = _para_admin([versao])
        return Response(VersaoParaAdminSerializer(saida).data, status=status.HTTP_201_CREATED)


class RetirarVersaoView(APIView):
    """Deixa de oferecer uma versão. O registro e o arquivo ficam."""

    permission_classes = (EhAdmin,)

    @extend_schema(
        operation_id="aplicativo_retirar",
        summary="Retira uma versão do aplicativo, com motivo",
        request=RetirarVersaoSerializer,
        responses=VersaoParaAdminSerializer,
    )
    def post(self, request: Request, versao_id: uuid.UUID) -> Response:
        entrada = RetirarVersaoSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        versao = versoes.retirar(ator_id=_ator_id(request), versao_id=versao_id, **entrada.validated_data)
        [saida] = _para_admin([versao])
        return Response(VersaoParaAdminSerializer(saida).data)


class ArquivoDaVersaoView(APIView):
    """Confere a sessão e manda o proxy entregar o APK, que não passa pela API (ADR-035)."""

    permission_classes = (IsAuthenticated,)

    @extend_schema(
        operation_id="aplicativo_arquivo",
        summary="Baixa o APK da versão oferecida",
        description="Só a versão atual. Qualquer outra responde 404, também a que foi retirada.",
        responses=resposta_de_arquivo(_TIPO_DO_APK),
    )
    def get(self, request: Request, versao_id: uuid.UUID) -> HttpResponse:
        versao = versoes.para_baixar(versao_id)
        resposta = HttpResponse(content_type=_TIPO_DO_APK)
        # Quem troca este cabeçalho pelo arquivo é o Caddy (infra/Caddyfile), que não o deixa sair.
        resposta["X-Accel-Redirect"] = f"/{versoes.nome_do_arquivo(versao)}"
        resposta["Content-Disposition"] = f'attachment; filename="club-manager-{versao.versao}.apk"'
        resposta["Cache-Control"] = "private, no-store"
        resposta["X-Content-Type-Options"] = "nosniff"
        return resposta


class LinksDoAppView(APIView):
    """Diz ao Android qual app, assinado com qual chave, abre os links de acesso do site (RF-203).

    O proxy o publica em `/.well-known/assetlinks.json`. A impressão digital é pública: está em todo APK.
    """

    permission_classes = (AllowAny,)

    def perform_content_negotiation(self, request: Request, force: bool = False) -> Any:
        """Um arquivo só tem uma forma: o `Accept` de quem o lê não o recusa."""
        return super().perform_content_negotiation(request, force=True)

    @extend_schema(
        operation_id="aplicativo_links",
        summary="Declara o aplicativo que abre os links de acesso do clube",
        description=(
            "O proxy a entrega em `/.well-known/assetlinks.json`, no formato que o Android lê. Sem a "
            "impressão digital da chave no servidor, responde 404, e os links seguem no navegador."
        ),
        responses={200: LinkDoAppSerializer(many=True), **erros_da_rota(404)},
    )
    def get(self, request: Request) -> JsonResponse:
        if not settings.IMPRESSAO_DO_APLICATIVO:
            raise erro("NOT_FOUND", "O aplicativo ainda não abre os links do site.")
        alvo = {
            "namespace": "android_app",
            "package_name": PACOTE,
            "sha256_cert_fingerprints": [com_dois_pontos(settings.IMPRESSAO_DO_APLICATIVO)],
        }
        declaracao = {"relation": ["delegate_permission/common.handle_all_urls"], "target": alvo}
        resposta = JsonResponse([declaracao], safe=False)
        resposta["Cache-Control"] = "public, max-age=300"
        resposta["X-Content-Type-Options"] = "nosniff"
        return resposta
