from django.urls import path

from marca.http import views

urlpatterns = [
    path("", views.MarcaConfiguracaoView.as_view(), name="marca-configuracao"),
    path("acoes/", views.MarcaAcoesGeraisView.as_view(), name="marca-acoes"),
    path("ativos/", views.MarcaAtivosUploadView.as_view(), name="marca-ativos-upload"),
    path("ativos/<uuid:ativo_id>/", views.MarcaAtivoEntregaView.as_view(), name="marca-ativo-arquivo"),
    path("estilos/", views.MarcaEstilosView.as_view(), name="marca-estilos"),
    path("estilos/previa/", views.MarcaPreviaDoEstiloView.as_view(), name="marca-estilo-previa"),
    path("estilos/<uuid:estilo_id>/editar/", views.MarcaEditarEstiloView.as_view()),
    path("estilos/<uuid:estilo_id>/desativar/", views.MarcaDesativarEstiloView.as_view()),
    path("estilos/<uuid:estilo_id>/reativar/", views.MarcaReativarEstiloView.as_view()),
    path("restaurar/", views.MarcaRestaurarView.as_view(), name="marca-restaurar"),
    path("historico/", views.MarcaHistoricoView.as_view(), name="marca-historico"),
]
