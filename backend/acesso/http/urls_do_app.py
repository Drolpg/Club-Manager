"""Rotas do aplicativo, incluídas em `acesso/http/urls.py` como `app/` (ADR-023)."""

from django.urls import path

from acesso.http import views_do_app as views

urlpatterns = [
    path("sessao/", views.SessaoDoAppView.as_view(), name="acesso-app-sessao"),
    path("sessao/google/", views.SessaoGoogleDoAppView.as_view(), name="acesso-app-sessao-google"),
    path(
        "convites/consultar/",
        views.ConsultarConviteDoAppView.as_view(),
        name="acesso-app-convite-consultar",
    ),
    path("cadastros/", views.CadastrosDoAppView.as_view(), name="acesso-app-cadastros"),
    path("cadastros/google/", views.CadastroGoogleDoAppView.as_view(), name="acesso-app-cadastro-google"),
    path("verificacoes/", views.VerificacoesDoAppView.as_view(), name="acesso-app-verificacoes"),
    path(
        "verificacoes/reenviar/",
        views.ReenviarVerificacaoDoAppView.as_view(),
        name="acesso-app-verificacao-reenviar",
    ),
    path("senhas/recuperar/", views.RecuperarSenhaDoAppView.as_view(), name="acesso-app-senha-recuperar"),
    path("senhas/redefinir/", views.RedefinirSenhaDoAppView.as_view(), name="acesso-app-senha-redefinir"),
]
