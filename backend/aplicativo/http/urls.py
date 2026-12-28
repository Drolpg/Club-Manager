from django.urls import path

from aplicativo.http import views

urlpatterns = [
    path("assetlinks/", views.LinksDoAppView.as_view(), name="aplicativo-links"),
    path("versao-atual/", views.VersaoAtualView.as_view(), name="aplicativo-versao-atual"),
    path("versoes/", views.VersoesView.as_view(), name="aplicativo-versoes"),
    path("versoes/<uuid:versao_id>/retirar/", views.RetirarVersaoView.as_view(), name="aplicativo-retirar"),
    path("versoes/<uuid:versao_id>/arquivo/", views.ArquivoDaVersaoView.as_view(), name="aplicativo-arquivo"),
]
