"""Rotas do aplicativo sob `acesso/app/` (ADR-023).

As rotas abertas não declaram autenticação: não leem o cookie do site nem o token, nunca abrem a sessão do
site e nunca pedem o token CSRF; por isso dispensam o CSRF (regra 13 da especificação funcional). O
middleware `CookiesForaDasRotasDoApp` garante que nenhuma resposta delas grava cookie. Cada rota chama o mesmo
serviço da rota do site correspondente, com os mesmos limites: nenhuma regra de acesso nova fica aqui.
"""

from typing import Any

from django.http import HttpRequest
from drf_spectacular.utils import extend_schema
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import NotAuthenticated
from rest_framework.permissions import AllowAny, BasePermission
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.serializers import Serializer
from rest_framework.views import APIView

from acesso.http.autenticacao import AutenticacaoPorToken
from acesso.http.permissions import SessaoDoAppAtual, limitar_por_ip
from acesso.http.serializers import (
    CadastroGoogleDoAppSerializer,
    CadastroSerializer,
    CredencialGoogleDoAppSerializer,
    EmailSerializer,
    IdentificadorSerializer,
    LoginDoAppRespostaSerializer,
    LoginDoAppSerializer,
    RedefinirSenhaSerializer,
    SessaoAtualDoAppSerializer,
    SessaoDoAplicativoSerializer,
    SituacaoSerializer,
    TokenSerializer,
    UsuarioSerializer,
)
from acesso.models import SessaoDoAplicativo, Usuario
from acesso.services import cadastro, convites, senha
from acesso.services import sessao_do_aplicativo as servico
from kernel.contrato import erros_da_rota
from kernel.http import origem

# Métodos da sessão atual que só aceitam o token; o POST do mesmo caminho é o login, aberto.
_METODOS_COM_TOKEN = frozenset({"GET", "DELETE"})
# O drf-spectacular põe o valor de `auth` direto em `security` (a anotação de tipo dele diz lista de textos).
_SO_O_TOKEN: Any = [{"token": []}]


def _sessao(sessao: SessaoDoAplicativo) -> dict[str, Any]:
    return dict(SessaoDoAplicativoSerializer(sessao, context={"atual_id": sessao.id}).data)


def _login_do_app(sessao: SessaoDoAplicativo, token: str, status: int = 200) -> Response:
    resposta = Response(
        {
            "token_de_acesso": token,
            "sessao": _sessao(sessao),
            "usuario": UsuarioSerializer(sessao.usuario).data,
        },
        status=status,
    )
    # O token só existe nesta resposta; nada no caminho deve guardá-la.
    resposta["Cache-Control"] = "no-store"
    return resposta


class RotaAbertaDoApp(APIView):
    """Base das rotas abertas do app: sem autenticação, sem CSRF, e o mesmo limite por IP das do site."""

    authentication_classes = ()
    permission_classes = (AllowAny,)

    def validar(self, request: Request, serializer: type[Serializer[Any]]) -> dict[str, Any]:
        limitar_por_ip(request)
        entrada = serializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        return dict(entrada.validated_data)


class SessaoDoAppView(RotaAbertaDoApp):
    """Entrar com senha (POST, aberto); ver e encerrar a sessão atual (GET e DELETE, só com o token).

    Os autenticadores são escolhidos pelo método: nenhum no POST, só o do token no GET e no DELETE. O cookie
    do site nunca é lido neste caminho, e o DELETE nunca encerra a sessão do site.
    """

    def initialize_request(self, request: HttpRequest, *args: Any, **kwargs: Any) -> Request:
        self._metodo = request.method
        return super().initialize_request(request, *args, **kwargs)

    def _com_token(self) -> bool:
        # O gerador do contrato instancia a view com uma requisição simulada, sem `initialize_request`.
        metodo = getattr(self, "_metodo", None) or getattr(getattr(self, "request", None), "method", None)
        return metodo in _METODOS_COM_TOKEN

    def get_authenticators(self) -> list[BaseAuthentication]:
        return [AutenticacaoPorToken()] if self._com_token() else []

    def get_permissions(self) -> list[BasePermission]:
        return [SessaoDoAppAtual()] if self._com_token() else [AllowAny()]

    @extend_schema(
        summary="Entrar no app com senha",
        request=LoginDoAppSerializer,
        responses={200: LoginDoAppRespostaSerializer, **erros_da_rota(401, 403)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        dados = self.validar(request, LoginDoAppSerializer)
        aparelho = dados["aparelho"]
        sessao, token = servico.entrar_com_senha(
            identificador=dados["identificador"],
            senha=dados["senha"],
            origem=origem(request._request),
            instalacao_id=aparelho["instalacao_id"],
            plataforma=aparelho["plataforma"],
            modelo=aparelho["modelo"],
        )
        return _login_do_app(sessao, token)

    # Só o token, explícito no contrato: não depende de como o gerador instancia a view.
    @extend_schema(
        summary="A sessão do aplicativo atual",
        responses=SessaoAtualDoAppSerializer,
        auth=_SO_O_TOKEN,
    )
    def get(self, request: Request) -> Response:
        sessao = _sessao_atual(request)
        return Response({"usuario": UsuarioSerializer(sessao.usuario).data, "sessao": _sessao(sessao)})

    @extend_schema(summary="Sair do app", responses={204: None}, auth=_SO_O_TOKEN)
    def delete(self, request: Request) -> Response:
        sessao = _sessao_atual(request)
        servico.sair(ator=sessao.usuario, sessao_id=sessao.id)
        return Response(status=204)


def _sessao_atual(request: Request) -> SessaoDoAplicativo:
    """A sessão que autenticou a requisição. A permissão já garantiu que há uma."""
    if not (isinstance(request.auth, SessaoDoAplicativo) and isinstance(request.user, Usuario)):
        raise NotAuthenticated
    return request.auth


class SessaoGoogleDoAppView(RotaAbertaDoApp):
    @extend_schema(
        summary="Entrar no app com o Google",
        request=CredencialGoogleDoAppSerializer,
        responses={200: LoginDoAppRespostaSerializer, **erros_da_rota(401, 403)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        dados = self.validar(request, CredencialGoogleDoAppSerializer)
        aparelho = dados["aparelho"]
        sessao, token = servico.entrar_com_google(
            credencial=dados["credencial"],
            instalacao_id=aparelho["instalacao_id"],
            plataforma=aparelho["plataforma"],
            modelo=aparelho["modelo"],
        )
        return _login_do_app(sessao, token)


class ConsultarConviteDoAppView(RotaAbertaDoApp):
    @extend_schema(
        summary="Consultar convite pelo app",
        request=TokenSerializer,
        responses={204: None, **erros_da_rota(404)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        convites.consultar(token=self.validar(request, TokenSerializer)["token"])
        return Response(status=204)


class CadastrosDoAppView(RotaAbertaDoApp):
    @extend_schema(
        summary="Cadastrar-se pelo convite, pelo app",
        request=CadastroSerializer,
        responses={201: SituacaoSerializer, **erros_da_rota(404, 409)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        usuario = cadastro.cadastrar(**self.validar(request, CadastroSerializer))
        return Response({"situacao": usuario.situacao}, status=201)


class CadastroGoogleDoAppView(RotaAbertaDoApp):
    @extend_schema(
        summary="Cadastrar-se pelo convite com o Google, pelo app",
        request=CadastroGoogleDoAppSerializer,
        responses={201: LoginDoAppRespostaSerializer, **erros_da_rota(401, 404, 409)},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        dados = self.validar(request, CadastroGoogleDoAppSerializer)
        aparelho = dados.pop("aparelho")
        sessao, token = servico.cadastrar_com_google(
            **dados,
            instalacao_id=aparelho["instalacao_id"],
            plataforma=aparelho["plataforma"],
            modelo=aparelho["modelo"],
        )
        return _login_do_app(sessao, token, status=201)


class VerificacoesDoAppView(RotaAbertaDoApp):
    @extend_schema(
        summary="Verificar o e-mail pelo app", request=TokenSerializer, responses={204: None}, auth=[]
    )
    def post(self, request: Request) -> Response:
        cadastro.verificar(token=self.validar(request, TokenSerializer)["token"])
        return Response(status=204)


class ReenviarVerificacaoDoAppView(RotaAbertaDoApp):
    @extend_schema(
        summary="Reenviar o link de verificação pelo app",
        description="Responde sempre 204, exista a conta ou não.",
        request=IdentificadorSerializer,
        responses={204: None},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        dados = self.validar(request, IdentificadorSerializer)
        cadastro.reenviar_verificacao(identificador=dados["identificador"])
        return Response(status=204)


class RecuperarSenhaDoAppView(RotaAbertaDoApp):
    @extend_schema(
        summary="Pedir a recuperação de senha pelo app",
        description="Responde sempre 204, exista a conta ou não.",
        request=EmailSerializer,
        responses={204: None},
        auth=[],
    )
    def post(self, request: Request) -> Response:
        senha.pedir_recuperacao(email=self.validar(request, EmailSerializer)["email"])
        return Response(status=204)


class RedefinirSenhaDoAppView(RotaAbertaDoApp):
    @extend_schema(
        summary="Redefinir a senha pelo app", request=RedefinirSenhaSerializer, responses={204: None}, auth=[]
    )
    def post(self, request: Request) -> Response:
        senha.redefinir(**self.validar(request, RedefinirSenhaSerializer))
        return Response(status=204)
