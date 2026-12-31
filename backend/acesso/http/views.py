import uuid
from typing import Any

from django.conf import settings
from django.contrib.auth import logout
from django.http import HttpRequest
from django.http.response import HttpResponseBase
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from drf_spectacular.utils import extend_schema
from rest_framework.exceptions import NotAuthenticated
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.serializers import Serializer
from rest_framework.views import APIView

from acesso import portas
from acesso.http.permissions import EhAdmin, PodeGerenciarConvites, limitar_por_ip
from acesso.http.serializers import (
    AcoesGeraisSerializer,
    AnonimizacaoSerializer,
    CadastroGoogleSerializer,
    CadastroSerializer,
    ConfiguracaoSerializer,
    ConfirmacaoDaTrocaDeEmailSerializer,
    ConsultaDeUsuariosSerializer,
    ConviteGeradoSerializer,
    ConviteSerializer,
    CredencialGoogleSerializer,
    EmailSerializer,
    EncerradasSerializer,
    HistoricoSerializer,
    IdentificadorSerializer,
    LinkDaTrocaDeEmailSerializer,
    LoginSerializer,
    NomeDoUsuarioSerializer,
    PedidoDeTrocaDeEmailSerializer,
    RedefinirSenhaSerializer,
    SessaoDoAplicativoSerializer,
    SessaoSerializer,
    SituacaoSerializer,
    TelefoneSerializer,
    TokenSerializer,
    TrocaDeEmailEmAbertoSerializer,
    UsuarioDoAdminSerializer,
    UsuarioSerializer,
)
from acesso.models import Convite, SessaoDoAplicativo, Usuario
from acesso.services import (
    anonimizacao,
    autorizacao,
    cadastro,
    convites,
    correcao,
    historico,
    senha,
    sessao,
    sessao_do_aplicativo,
    usuarios,
)
from acesso.services import google as servico_google
from kernel.contrato import erros_da_rota
from kernel.http import origem
from kernel.idempotencia import idempotente


def _ator(request: Request) -> Usuario:
    """O usuário logado. As permissões da view já garantiram que há um."""
    if not isinstance(request.user, Usuario):
        raise NotAuthenticated
    return request.user


def _sessao(usuario: Usuario | None) -> dict[str, object]:
    return {"usuario": UsuarioSerializer(usuario).data if usuario else None}


class SessaoView(APIView):
    """A sessão de quem está usando o site: consultar, entrar e sair."""

    def get_permissions(self) -> list[BasePermission]:
        if self.request.method == "DELETE":
            return [IsAuthenticated()]
        return [AllowAny()]

    @extend_schema(summary="Quem está logado", responses=SessaoSerializer, auth=[])
    @method_decorator(ensure_csrf_cookie)
    def get(self, request: Request) -> Response:
        usuario = request.user if isinstance(request.user, Usuario) else None
        return Response(_sessao(usuario))

    @extend_schema(
        summary="Entrar com senha",
        request=LoginSerializer,
        responses={200: SessaoSerializer, **erros_da_rota(401, 403)},
        auth=[],
    )
    @method_decorator(csrf_protect)
    def post(self, request: Request) -> Response:
        limitar_por_ip(request)
        entrada = LoginSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        usuario = sessao.autenticar(**entrada.validated_data, origem=origem(request._request))
        sessao.abrir_no_site(request._request, usuario)
        return Response(_sessao(usuario))

    @extend_schema(summary="Sair", responses={204: None})
    def delete(self, request: Request) -> Response:
        logout(request._request)
        return Response(status=204)


def _convite_gerado(convite: Convite, token: str) -> dict[str, object]:
    dados = dict(ConviteSerializer(convite, context={"agora": timezone.now()}).data)
    # O site lê o token do endereço e o envia no corpo; a API nunca recebe o token na URL.
    dados["link"] = f"{settings.SITE_URL}/convite/{token}"
    return dados


class AcoesGeraisView(APIView):
    """O que o usuário pode administrar em `acesso` agora (RF-169, ADR-026)."""

    permission_classes = (IsAuthenticated,)

    @extend_schema(
        operation_id="acesso_acoes_gerais",
        summary="Ações gerais de acesso",
        description=(
            "O que quem pergunta pode administrar em acesso agora: `gerenciar_usuarios` e "
            "`gerenciar_convites`. Quem não tem nenhuma recebe a lista vazia, e não 403. Cada comando "
            "continua conferido na própria rota."
        ),
        responses=AcoesGeraisSerializer,
    )
    def get(self, request: Request) -> Response:
        return Response(AcoesGeraisSerializer({"acoes": autorizacao.acoes_gerais(_ator(request))}).data)


class ConvitesView(APIView):
    permission_classes = (PodeGerenciarConvites,)

    @extend_schema(summary="Listar convites", responses=ConviteSerializer(many=True))
    def get(self, request: Request) -> Response:
        lista = convites.listar(ator=_ator(request))
        return Response(ConviteSerializer(lista, many=True, context={"agora": timezone.now()}).data)

    @extend_schema(summary="Gerar convite", request=None, responses={201: ConviteGeradoSerializer})
    @idempotente(guarda_resposta=False)
    def post(self, request: Request) -> Response:
        convite, token = convites.gerar(ator=_ator(request))
        return Response(_convite_gerado(convite, token), status=201)


class RegenerarConviteView(APIView):
    permission_classes = (PodeGerenciarConvites,)

    @extend_schema(summary="Regenerar convite", request=None, responses={201: ConviteGeradoSerializer})
    def post(self, request: Request, convite_id: uuid.UUID) -> Response:
        convite, token = convites.regenerar(ator=_ator(request), convite_id=convite_id)
        return Response(_convite_gerado(convite, token), status=201)


class RevogarConviteView(APIView):
    permission_classes = (PodeGerenciarConvites,)

    @extend_schema(summary="Revogar convite", request=None, responses=ConviteSerializer)
    def post(self, request: Request, convite_id: uuid.UUID) -> Response:
        convite = convites.revogar(ator=_ator(request), convite_id=convite_id)
        return Response(ConviteSerializer(convite, context={"agora": timezone.now()}).data)


class ConsultarConviteView(APIView):
    """Diz ao site se um link de convite ainda vale, antes de mostrar o formulário de cadastro."""

    permission_classes = (AllowAny,)

    @extend_schema(
        summary="Consultar convite",
        request=TokenSerializer,
        responses={204: None, **erros_da_rota(403, 404)},
        auth=[],
    )
    @method_decorator(csrf_protect)
    def post(self, request: Request) -> Response:
        limitar_por_ip(request)
        entrada = TokenSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        convites.consultar(token=entrada.validated_data["token"])
        return Response(status=204)


class RotaAbertaDeEscrita(APIView):
    """Base das rotas que qualquer pessoa pode chamar: exigem o token CSRF e contam para o limite por IP."""

    permission_classes = (AllowAny,)

    @method_decorator(csrf_protect)
    def dispatch(self, request: HttpRequest, *args: Any, **kwargs: Any) -> HttpResponseBase:
        return super().dispatch(request, *args, **kwargs)

    def validar(self, request: Request, serializer: type[Serializer[Any]]) -> dict[str, Any]:
        limitar_por_ip(request)
        entrada = serializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        return dict(entrada.validated_data)


class CadastrosView(RotaAbertaDeEscrita):
    @extend_schema(
        summary="Cadastrar-se pelo convite",
        request=CadastroSerializer,
        responses={201: SituacaoSerializer, **erros_da_rota(403, 404, 409)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        usuario = cadastro.cadastrar(**self.validar(request, CadastroSerializer))
        return Response({"situacao": usuario.situacao}, status=201)


class VerificacoesView(RotaAbertaDeEscrita):
    @extend_schema(
        summary="Verificar o e-mail",
        request=TokenSerializer,
        responses={204: None, **erros_da_rota(403)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        cadastro.verificar(token=self.validar(request, TokenSerializer)["token"])
        return Response(status=204)


class ReenviarVerificacaoView(RotaAbertaDeEscrita):
    @extend_schema(
        summary="Reenviar o link de verificação",
        description="Responde sempre 204, exista a conta ou não.",
        request=IdentificadorSerializer,
        responses={204: None, **erros_da_rota(403)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        dados = self.validar(request, IdentificadorSerializer)
        cadastro.reenviar_verificacao(identificador=dados["identificador"])
        return Response(status=204)


class RecuperarSenhaView(RotaAbertaDeEscrita):
    @extend_schema(
        summary="Pedir a recuperação de senha",
        description="Responde sempre 204, exista a conta ou não.",
        request=EmailSerializer,
        responses={204: None, **erros_da_rota(403)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        senha.pedir_recuperacao(email=self.validar(request, EmailSerializer)["email"])
        return Response(status=204)


class RedefinirSenhaView(RotaAbertaDeEscrita):
    @extend_schema(
        summary="Redefinir a senha",
        request=RedefinirSenhaSerializer,
        responses={204: None, **erros_da_rota(403)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        senha.redefinir(**self.validar(request, RedefinirSenhaSerializer))
        return Response(status=204)


class UsuariosView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(
        summary="Listar usuários",
        description="Por nome. `busca` procura no nome, no nome de usuário e no e-mail.",
        parameters=[ConsultaDeUsuariosSerializer],
        responses=UsuarioDoAdminSerializer(many=True),
    )
    def get(self, request: Request) -> Response:
        ator = _ator(request)
        filtros = ConsultaDeUsuariosSerializer(data=request.query_params)
        filtros.is_valid(raise_exception=True)
        lista = usuarios.listar(ator=ator, **filtros.validated_data)
        # Uma consulta à porta para a lista inteira, e não uma por usuário.
        com_cargo = portas.usuarios_com_cargo([u.id for u in lista])
        return Response(
            UsuarioDoAdminSerializer(lista, many=True, context={"com_cargo": com_cargo, "ator": ator}).data
        )


_ACOES_DE_USUARIO = {
    "desativar": usuarios.desativar,
    "reativar": usuarios.reativar,
    "tornar-admin": usuarios.tornar_admin,
    "remover-admin": usuarios.remover_admin,
}


class AcaoDeUsuarioView(APIView):
    """Desativar, reativar, dar e tirar o papel de admin. A ação vem da rota (`acao`)."""

    permission_classes = (EhAdmin,)
    acao = ""

    @extend_schema(request=None, responses=UsuarioDoAdminSerializer)
    def post(self, request: Request, usuario_id: uuid.UUID) -> Response:
        ator = _ator(request)
        return _usuario_do_admin(_ACOES_DE_USUARIO[self.acao](ator=ator, usuario_id=usuario_id), ator)


def _usuario_do_admin(usuario: Usuario, ator: Usuario) -> Response:
    com_cargo = portas.usuarios_com_cargo([usuario.id])
    return Response(UsuarioDoAdminSerializer(usuario, context={"com_cargo": com_cargo, "ator": ator}).data)


class NomeDoUsuarioView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(
        summary="Corrigir o nome de um usuário",
        description=(
            "De conta ativa ou desativada, inclusive a de quem pede. O nome novo aparece também nos "
            "registros antigos. Só a conta ativa é avisada, por e-mail. Até 5 correções por hora por conta e "
            "20 por quem pede."
        ),
        request=NomeDoUsuarioSerializer,
        responses={200: UsuarioDoAdminSerializer, **erros_da_rota(429, 503)},
    )
    def post(self, request: Request, usuario_id: uuid.UUID) -> Response:
        ator = _ator(request)
        entrada = NomeDoUsuarioSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        usuario = correcao.corrigir_nome(ator=ator, usuario_id=usuario_id, **entrada.validated_data)
        return _usuario_do_admin(usuario, ator)


class AnonimizarUsuarioView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(
        summary="Anonimizar um usuário",
        description=(
            "Só de conta desativada, sem cobrança nem saída em andamento, e nunca a de quem pede. **Não tem "
            "volta:** o nome, o nome de usuário, o e-mail, o telefone e o vínculo com o Google saem do "
            "cadastro, e os registros antigos passam a mostrar um marcador. A senha errada volta no campo "
            "`senha`, com 400."
        ),
        request=AnonimizacaoSerializer,
        responses={200: UsuarioDoAdminSerializer, **erros_da_rota(429, 503)},
    )
    def post(self, request: Request, usuario_id: uuid.UUID) -> Response:
        ator = _ator(request)
        entrada = AnonimizacaoSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        usuario = anonimizacao.anonimizar(
            ator=ator, usuario_id=usuario_id, **entrada.validated_data, origem=origem(request._request)
        )
        return _usuario_do_admin(usuario, ator)


class ReenviarVerificacaoDoUsuarioView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(
        summary="Reenviar o link de verificação de um usuário",
        description=(
            "Só de quem aguarda verificação, e dentro das 24 horas do cadastro, que não são estendidas. "
            "Confirma o pedido, e não a entrega. Até 3 por hora por conta, somados aos da própria pessoa, e "
            "20 por quem pede."
        ),
        request=None,
        responses={202: None, **erros_da_rota(429, 503)},
    )
    def post(self, request: Request, usuario_id: uuid.UUID) -> Response:
        cadastro.reenviar_pelo_admin(ator=_ator(request), usuario_id=usuario_id)
        return Response(status=202)


class ExcluirCadastroView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(
        summary="Excluir um cadastro que aguarda verificação",
        description=(
            "**Não tem volta.** O nome de usuário e o e-mail ficam livres, e o convite que a pessoa usou "
            "continua usado. Quem já verificou o e-mail nunca é excluído: é desativado."
        ),
        request=None,
        responses={204: None},
    )
    def post(self, request: Request, usuario_id: uuid.UUID) -> Response:
        cadastro.excluir_pendente(ator=_ator(request), usuario_id=usuario_id)
        return Response(status=204)


class PedirTrocaDeEmailView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(
        summary="Pedir a troca do e-mail de um usuário",
        description=(
            "Nada muda ainda: o endereço novo recebe um link, que só conclui com a senha da conta, e o atual "
            "recebe um aviso. Um pedido novo cancela o anterior. Até 3 pedidos por hora por conta e por "
            "endereço novo, e 10 por quem pede."
        ),
        request=PedidoDeTrocaDeEmailSerializer,
        responses={202: None, **erros_da_rota(429, 503)},
    )
    def post(self, request: Request, usuario_id: uuid.UUID) -> Response:
        ator = _ator(request)
        entrada = PedidoDeTrocaDeEmailSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        correcao.pedir_troca_de_email(ator=ator, usuario_id=usuario_id, **entrada.validated_data)
        return Response(status=202)


class ConsultarTrocaDeEmailView(RotaAbertaDeEscrita):
    """Diz à tela para qual endereço a conta vai, antes de a pessoa digitar a senha."""

    @extend_schema(
        summary="Consultar o link da troca de e-mail",
        description="O link vencido, usado, cancelado ou de conta desativada responde sempre igual.",
        request=LinkDaTrocaDeEmailSerializer,
        responses={200: TrocaDeEmailEmAbertoSerializer, **erros_da_rota(403)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        troca = correcao.consultar_troca_de_email(**self.validar(request, LinkDaTrocaDeEmailSerializer))
        return Response(TrocaDeEmailEmAbertoSerializer(troca).data)


class ConfirmarTrocaDeEmailView(RotaAbertaDeEscrita):
    @extend_schema(
        summary="Confirmar a troca de e-mail",
        description=(
            "Com o link e a senha da conta. Encerra todas as sessões dela, inclusive a de quem confirma. A "
            "senha errada volta no campo `senha`, com 400."
        ),
        request=ConfirmacaoDaTrocaDeEmailSerializer,
        responses={204: None, **erros_da_rota(403, 409)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        dados = self.validar(request, ConfirmacaoDaTrocaDeEmailSerializer)
        usuario_id = correcao.confirmar_troca_de_email(**dados, origem=origem(request._request))
        sessao.sair_do_site_se_for(request._request, usuario_id)
        return Response(status=204)


class TelefoneView(APIView):
    """O usuário troca o próprio telefone. A rota não tem `usuario_id`: o alvo é sempre quem está logado."""

    permission_classes = (IsAuthenticated,)

    @extend_schema(request=TelefoneSerializer, responses=TelefoneSerializer)
    def post(self, request: Request) -> Response:
        entrada = TelefoneSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        usuario = usuarios.alterar_telefone(ator=_ator(request), telefone=entrada.validated_data["telefone"])
        return Response({"telefone": usuario.telefone})


class SessaoGoogleView(RotaAbertaDeEscrita):
    @extend_schema(
        summary="Entrar com o Google",
        request=CredencialGoogleSerializer,
        responses={200: SessaoSerializer, **erros_da_rota(401, 403)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        dados = self.validar(request, CredencialGoogleSerializer)
        usuario = servico_google.entrar(servico_google.identificar(dados["credencial"]))
        sessao.abrir_no_site(request._request, usuario)
        return Response(_sessao(usuario))


class CadastroGoogleView(RotaAbertaDeEscrita):
    @extend_schema(
        summary="Cadastrar-se pelo convite com o Google",
        request=CadastroGoogleSerializer,
        responses={201: SessaoSerializer, **erros_da_rota(401, 403, 404, 409)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        dados = self.validar(request, CadastroGoogleSerializer)
        identidade = servico_google.identificar(dados.pop("credencial"))
        usuario = servico_google.cadastrar(identidade, **dados)
        sessao.abrir_no_site(request._request, usuario)
        return Response(_sessao(usuario), status=201)


class ConfiguracaoView(APIView):
    """O que o site precisa saber antes do login. Não traz nada sensível."""

    permission_classes = (AllowAny,)

    @extend_schema(summary="Configuração pública do acesso", responses=ConfiguracaoSerializer, auth=[])
    def get(self, request: Request) -> Response:
        return Response({"google_client_id": settings.GOOGLE_CLIENT_ID or None})


class HistoricoDoUsuarioView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(summary="Histórico de um usuário", responses=HistoricoSerializer(many=True))
    def get(self, request: Request, usuario_id: uuid.UUID) -> Response:
        registros = historico.do_usuario(ator=_ator(request), usuario_id=usuario_id)
        return Response(HistoricoSerializer(registros, many=True).data)


class HistoricoDoConviteView(APIView):
    permission_classes = (PodeGerenciarConvites,)

    @extend_schema(summary="Histórico de um convite", responses=HistoricoSerializer(many=True))
    def get(self, request: Request, convite_id: uuid.UUID) -> Response:
        registros = historico.do_convite(ator=_ator(request), convite_id=convite_id)
        return Response(HistoricoSerializer(registros, many=True).data)


# Sessões do aplicativo: as próprias (com o token ou o cookie) e as de um usuário, para o admin (ADR-023).


def _sessoes(sessoes: list[SessaoDoAplicativo], request: Request) -> list[dict[str, Any]]:
    # Só a requisição com token tem uma sessão atual; pelo site, nenhuma é marcada.
    atual = request.auth.id if isinstance(request.auth, SessaoDoAplicativo) else None
    return list(SessaoDoAplicativoSerializer(sessoes, many=True, context={"atual_id": atual}).data)


class MinhasSessoesDoAplicativoView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(summary="Minhas sessões do aplicativo", responses=SessaoDoAplicativoSerializer(many=True))
    def get(self, request: Request) -> Response:
        return Response(_sessoes(sessao_do_aplicativo.listar_minhas(ator=_ator(request)), request))


class EncerrarMinhaSessaoDoAplicativoView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(
        summary="Encerrar uma das minhas sessões do aplicativo", request=None, responses={204: None}
    )
    def post(self, request: Request, sessao_id: uuid.UUID) -> Response:
        sessao_do_aplicativo.encerrar_minha(ator=_ator(request), sessao_id=sessao_id)
        return Response(status=204)


class EncerrarTodasAsMinhasSessoesDoAplicativoView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(summary="Sair de todos os aparelhos", request=None, responses=EncerradasSerializer)
    def post(self, request: Request) -> Response:
        return Response({"encerradas": sessao_do_aplicativo.encerrar_todas_as_minhas(ator=_ator(request))})


class SessoesDoAplicativoDoUsuarioView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(
        summary="Sessões do aplicativo de um usuário", responses=SessaoDoAplicativoSerializer(many=True)
    )
    def get(self, request: Request, usuario_id: uuid.UUID) -> Response:
        sessoes = sessao_do_aplicativo.listar_do_usuario(ator=_ator(request), usuario_id=usuario_id)
        return Response(_sessoes(sessoes, request))


class EncerrarSessaoDoAplicativoDoUsuarioView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(
        summary="Encerrar uma sessão do aplicativo de um usuário", request=None, responses={204: None}
    )
    def post(self, request: Request, usuario_id: uuid.UUID, sessao_id: uuid.UUID) -> Response:
        sessao_do_aplicativo.encerrar_do_usuario(
            ator=_ator(request), usuario_id=usuario_id, sessao_id=sessao_id
        )
        return Response(status=204)


class EncerrarTodasDoUsuarioView(APIView):
    permission_classes = (EhAdmin,)

    @extend_schema(
        summary="Encerrar todas as sessões do aplicativo de um usuário",
        request=None,
        responses=EncerradasSerializer,
    )
    def post(self, request: Request, usuario_id: uuid.UUID) -> Response:
        encerradas = sessao_do_aplicativo.encerrar_todas_do_usuario(
            ator=_ator(request), usuario_id=usuario_id
        )
        return Response({"encerradas": encerradas})
