"""Configuração do aplicativo `marca`."""

from django.apps import AppConfig

PERM_GERENCIAR_MARCA = "marca.gerenciar"


class MarcaConfig(AppConfig):
    name = "marca"
    verbose_name = "Marca"

    def ready(self) -> None:
        """Declara a permissão `marca.gerenciar`, sem concessão automática, e entrega a marca aos e-mails."""
        from kernel import correio
        from marca.services.email import marca_para_email
        from permissoes import public as permissoes

        correio.registrar_marca(marca_para_email)

        permissoes.registrar_permissao(
            PERM_GERENCIAR_MARCA,
            "Gerenciar marca",
            "Configurar identidade visual, cores, tema padrão, escudo, símbolo, ícones e estilos do clube.",
        )
