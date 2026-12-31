from django.urls import include, path

from acesso.http import views

urlpatterns = [
    path("acoes/", views.AcoesGeraisView.as_view(), name="acesso-acoes"),
    path("app/", include("acesso.http.urls_do_app")),
    path("configuracao/", views.ConfiguracaoView.as_view(), name="acesso-configuracao"),
    path("sessao/", views.SessaoView.as_view(), name="acesso-sessao"),
    path("sessao/google/", views.SessaoGoogleView.as_view(), name="acesso-sessao-google"),
    path("convites/", views.ConvitesView.as_view(), name="acesso-convites"),
    path("convites/consultar/", views.ConsultarConviteView.as_view(), name="acesso-convite-consultar"),
    path(
        "convites/<uuid:convite_id>/regenerar/",
        views.RegenerarConviteView.as_view(),
        name="acesso-convite-regenerar",
    ),
    path(
        "convites/<uuid:convite_id>/revogar/",
        views.RevogarConviteView.as_view(),
        name="acesso-convite-revogar",
    ),
    path(
        "convites/<uuid:convite_id>/historico/",
        views.HistoricoDoConviteView.as_view(),
        name="acesso-convite-historico",
    ),
    path("cadastros/", views.CadastrosView.as_view(), name="acesso-cadastros"),
    path("cadastros/google/", views.CadastroGoogleView.as_view(), name="acesso-cadastro-google"),
    path("verificacoes/", views.VerificacoesView.as_view(), name="acesso-verificacoes"),
    path(
        "verificacoes/reenviar/",
        views.ReenviarVerificacaoView.as_view(),
        name="acesso-verificacao-reenviar",
    ),
    path("telefone/", views.TelefoneView.as_view(), name="acesso-telefone"),
    path("senhas/recuperar/", views.RecuperarSenhaView.as_view(), name="acesso-senha-recuperar"),
    path("senhas/redefinir/", views.RedefinirSenhaView.as_view(), name="acesso-senha-redefinir"),
    path(
        "sessoes-do-aplicativo/",
        views.MinhasSessoesDoAplicativoView.as_view(),
        name="acesso-sessoes-do-aplicativo",
    ),
    path(
        "sessoes-do-aplicativo/encerrar-todas/",
        views.EncerrarTodasAsMinhasSessoesDoAplicativoView.as_view(),
        name="acesso-sessoes-do-aplicativo-encerrar-todas",
    ),
    path(
        "sessoes-do-aplicativo/<uuid:sessao_id>/encerrar/",
        views.EncerrarMinhaSessaoDoAplicativoView.as_view(),
        name="acesso-sessao-do-aplicativo-encerrar",
    ),
    path("usuarios/", views.UsuariosView.as_view(), name="acesso-usuarios"),
    path(
        "usuarios/<uuid:usuario_id>/sessoes-do-aplicativo/",
        views.SessoesDoAplicativoDoUsuarioView.as_view(),
        name="acesso-usuario-sessoes-do-aplicativo",
    ),
    path(
        "usuarios/<uuid:usuario_id>/sessoes-do-aplicativo/encerrar-todas/",
        views.EncerrarTodasDoUsuarioView.as_view(),
        name="acesso-usuario-sessoes-do-aplicativo-encerrar-todas",
    ),
    path(
        "usuarios/<uuid:usuario_id>/sessoes-do-aplicativo/<uuid:sessao_id>/encerrar/",
        views.EncerrarSessaoDoAplicativoDoUsuarioView.as_view(),
        name="acesso-usuario-sessao-do-aplicativo-encerrar",
    ),
    path(
        "usuarios/<uuid:usuario_id>/historico/",
        views.HistoricoDoUsuarioView.as_view(),
        name="acesso-usuario-historico",
    ),
    path(
        "trocas-de-email/consultar/",
        views.ConsultarTrocaDeEmailView.as_view(),
        name="acesso-troca-de-email-consultar",
    ),
    path(
        "trocas-de-email/confirmar/",
        views.ConfirmarTrocaDeEmailView.as_view(),
        name="acesso-troca-de-email-confirmar",
    ),
    path(
        "usuarios/<uuid:usuario_id>/trocar-email/",
        views.PedirTrocaDeEmailView.as_view(),
        name="acesso-usuario-trocar-email",
    ),
    path(
        "usuarios/<uuid:usuario_id>/anonimizar/",
        views.AnonimizarUsuarioView.as_view(),
        name="acesso-usuario-anonimizar",
    ),
    path(
        "usuarios/<uuid:usuario_id>/reenviar-verificacao/",
        views.ReenviarVerificacaoDoUsuarioView.as_view(),
        name="acesso-usuario-reenviar-verificacao",
    ),
    path(
        "usuarios/<uuid:usuario_id>/excluir-cadastro/",
        views.ExcluirCadastroView.as_view(),
        name="acesso-usuario-excluir-cadastro",
    ),
    path("usuarios/<uuid:usuario_id>/nome/", views.NomeDoUsuarioView.as_view(), name="acesso-usuario-nome"),
    *(
        path(
            f"usuarios/<uuid:usuario_id>/{acao}/",
            views.AcaoDeUsuarioView.as_view(acao=acao),
            name=f"acesso-usuario-{acao}",
        )
        for acao in ("desativar", "reativar", "tornar-admin", "remover-admin")
    ),
]
