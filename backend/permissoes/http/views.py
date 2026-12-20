import uuid
from typing import Any, ClassVar

from drf_spectacular.utils import extend_schema
from rest_framework.exceptions import NotAuthenticated
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from permissoes import catalogo
from permissoes.http.permissions import EhAdmin, LeGestao
from permissoes.http.serializers import (
    AcoesGeraisSerializer,
    CargoOuSetorComAcoesSerializer,
    CatalogoSerializer,
    ClassificacaoEntradaSerializer,
    ConcessaoEntradaSerializer,
    ConcessaoSerializer,
    DetalheDoUsuarioParaAdminSerializer,
    DetalheDoUsuarioSerializer,
    HistoricoSerializer,
    NomeSerializer,
    ReferenciasSerializer,
)
from permissoes.models import Cargo, Setor
from permissoes.services import autorizacao, cargos_e_setores, classificacao, concessoes, consulta


def _ator_id(request: Request) -> uuid.UUID:
    """O ID de quem está logado. As permissões da view já garantiram que há um."""
    usuario_id = getattr(request.user, "id", None)
    if usuario_id is None:
        raise NotAuthenticated
    return uuid.UUID(str(usuario_id))


def _validar(request: Request, serializer: type[Any]) -> dict[str, Any]:
    entrada = serializer(data=request.data)
    entrada.is_valid(raise_exception=True)
    return dict(entrada.validated_data)


class AcoesGeraisView(APIView):
    """O que o usuário pode administrar em `permissoes` agora (RF-169, ADR-026)."""

    permission_classes = (IsAuthenticated,)

    @extend_schema(
        operation_id="permissoes_acoes_gerais",
        summary="Ações gerais de permissões",
        description=(
            "O que quem pergunta pode administrar em permissões agora: `gerenciar_cargos`, "
            "`gerenciar_setores` e `gerenciar_permissoes`. Quem não tem nenhuma recebe a lista vazia, "
            "e não 403. Cada comando continua conferido na própria rota."
        ),
        responses=AcoesGeraisSerializer,
    )
    def get(self, request: Request) -> Response:
        return Response(AcoesGeraisSerializer({"acoes": autorizacao.acoes_gerais(_ator_id(request))}).data)


class ReferenciasView(APIView):
    """Cargos ativos, setores ativos e usuários ativos para formulários do admin (RF-169)."""

    permission_classes = (EhAdmin,)

    @extend_schema(
        operation_id="permissoes_referencias",
        summary="Referências de permissões",
        description="Cargos ativos, setores ativos e usuários ativos ordenados por nome, só com id e nome.",
        responses=ReferenciasSerializer,
    )
    def get(self, request: Request) -> Response:
        return Response(ReferenciasSerializer(consulta.referencias(_ator_id(request))).data)


class ItensView(APIView):
    """Lista e cria cargos ou setores; `modelo` vem da rota."""

    modelo: ClassVar[type[Cargo] | type[Setor]] = Cargo

    def get_permissions(self) -> list[BasePermission]:
        return [LeGestao()] if self.request.method == "GET" else [EhAdmin()]

    @extend_schema(responses=CargoOuSetorComAcoesSerializer(many=True))
    def get(self, request: Request) -> Response:
        contexto = autorizacao.contexto_do_ator(_ator_id(request))
        itens = cargos_e_setores.listar(self.modelo)
        return Response(CargoOuSetorComAcoesSerializer(itens, many=True, context=contexto).data)

    @extend_schema(request=NomeSerializer, responses={201: CargoOuSetorComAcoesSerializer})
    def post(self, request: Request) -> Response:
        ator_id = _ator_id(request)
        nome = _validar(request, NomeSerializer)["nome"]
        item = cargos_e_setores.criar(self.modelo, ator_id=ator_id, nome=nome)
        contexto = autorizacao.contexto_do_ator(ator_id)
        return Response(CargoOuSetorComAcoesSerializer(item, context=contexto).data, status=201)


class RenomearItemView(APIView):
    """Renomear um cargo ou setor; `modelo` vem da rota."""

    permission_classes = (EhAdmin,)
    modelo: ClassVar[type[Cargo] | type[Setor]] = Cargo

    @extend_schema(request=NomeSerializer, responses=CargoOuSetorComAcoesSerializer)
    def post(self, request: Request, item_id: uuid.UUID) -> Response:
        ator_id = _ator_id(request)
        nome = _validar(request, NomeSerializer)["nome"]
        item = cargos_e_setores.renomear(self.modelo, ator_id=ator_id, item_id=item_id, nome=nome)
        contexto = autorizacao.contexto_do_ator(ator_id)
        return Response(CargoOuSetorComAcoesSerializer(item, context=contexto).data)


class AlterarSituacaoDeItemView(APIView):
    """Desativar ou reativar um cargo ou setor; `modelo` e `acao` vêm da rota."""

    permission_classes = (EhAdmin,)
    modelo: ClassVar[type[Cargo] | type[Setor]] = Cargo
    acao: ClassVar[str] = ""

    @extend_schema(request=None, responses=CargoOuSetorComAcoesSerializer)
    def post(self, request: Request, item_id: uuid.UUID) -> Response:
        ator_id = _ator_id(request)
        if self.acao == "desativar":
            item = cargos_e_setores.desativar(self.modelo, ator_id=ator_id, item_id=item_id)
        else:
            item = cargos_e_setores.reativar(self.modelo, ator_id=ator_id, item_id=item_id)
        contexto = autorizacao.contexto_do_ator(ator_id)
        return Response(CargoOuSetorComAcoesSerializer(item, context=contexto).data)


class HistoricoDeItemView(APIView):
    """O histórico de um cargo ou setor; `modelo` vem da rota."""

    permission_classes = (EhAdmin,)
    modelo: ClassVar[type[Cargo] | type[Setor]] = Cargo

    @extend_schema(summary="Histórico de um cargo ou setor", responses=HistoricoSerializer(many=True))
    def get(self, request: Request, item_id: uuid.UUID) -> Response:
        registros = cargos_e_setores.historico(self.modelo, ator_id=_ator_id(request), item_id=item_id)
        return Response(HistoricoSerializer(registros, many=True).data)


class CatalogoView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(summary="Catálogo de permissões", responses=CatalogoSerializer(many=True))
    def get(self, request: Request) -> Response:
        return Response(CatalogoSerializer(catalogo.listar(), many=True).data)


class ConcessoesView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(summary="Concessões ativas", responses=ConcessaoSerializer(many=True))
    def get(self, request: Request) -> Response:
        ator_id = _ator_id(request)
        ativas = concessoes.listar_ativas(ator_id)
        return Response(ConcessaoSerializer(concessoes.descrever(ativas, ator_id=ator_id), many=True).data)

    @extend_schema(
        summary="Conceder permissão",
        description="Responde 201 se criou e 200 se o alvo já tinha a permissão.",
        request=ConcessaoEntradaSerializer,
        responses={200: ConcessaoSerializer, 201: ConcessaoSerializer},
    )
    def post(self, request: Request) -> Response:
        ator_id = _ator_id(request)
        dados = _validar(request, ConcessaoEntradaSerializer)
        concessao, criada = concessoes.conceder(
            ator_id, dados["permissao"], dados["alvo_tipo"], dados["alvo_id"]
        )
        (info,) = concessoes.descrever([concessao], ator_id=ator_id)
        return Response(ConcessaoSerializer(info).data, status=201 if criada else 200)


class RevogarConcessaoView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(summary="Revogar concessão", request=None, responses=ConcessaoSerializer)
    def post(self, request: Request, concessao_id: uuid.UUID) -> Response:
        ator_id = _ator_id(request)
        concessao = concessoes.revogar(ator_id, concessao_id)
        (info,) = concessoes.descrever([concessao], ator_id=ator_id)
        return Response(ConcessaoSerializer(info).data)


class DetalheDoUsuarioView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(
        summary="Classificação e permissões de um usuário",
        responses=DetalheDoUsuarioParaAdminSerializer,
    )
    def get(self, request: Request, usuario_id: uuid.UUID) -> Response:
        detalhe = consulta.detalhe_para_admin(_ator_id(request), usuario_id)
        return Response(DetalheDoUsuarioParaAdminSerializer(detalhe).data)


class ClassificacaoView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(
        summary="Classificar um diretor",
        description="`cargo_id` nulo tira o cargo, e os setores junto. Responde com o detalhe do usuário.",
        request=ClassificacaoEntradaSerializer,
        responses=DetalheDoUsuarioParaAdminSerializer,
    )
    def put(self, request: Request, usuario_id: uuid.UUID) -> Response:
        ator_id = _ator_id(request)
        dados = _validar(request, ClassificacaoEntradaSerializer)
        classificacao.classificar(ator_id, usuario_id, dados["cargo_id"], dados["setor_ids"])
        detalhe = consulta.detalhe_para_admin(ator_id, usuario_id)
        return Response(DetalheDoUsuarioParaAdminSerializer(detalhe).data)


class AcessoTotalView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(
        operation_id="permissoes_usuario_acesso_total",
        summary="Conceder acesso total a um usuário",
        description="Responde 201 se criou e 200 se o usuário já tinha acesso total ativo.",
        request=None,
        responses={200: DetalheDoUsuarioParaAdminSerializer, 201: DetalheDoUsuarioParaAdminSerializer},
    )
    def post(self, request: Request, usuario_id: uuid.UUID) -> Response:
        ator_id = _ator_id(request)
        _, criada = concessoes.conceder_acesso_total(ator_id, usuario_id)
        detalhe = consulta.detalhe_para_admin(ator_id, usuario_id)
        return Response(DetalheDoUsuarioParaAdminSerializer(detalhe).data, status=201 if criada else 200)


class MinhasView(APIView):
    """O cargo, os setores e as permissões de quem pergunta. Nunca os de outra pessoa (CA-26)."""

    permission_classes = (IsAuthenticated,)

    @extend_schema(summary="Minhas permissões", responses=DetalheDoUsuarioSerializer)
    def get(self, request: Request) -> Response:
        return Response(DetalheDoUsuarioSerializer(consulta.detalhe_de(_ator_id(request))).data)
