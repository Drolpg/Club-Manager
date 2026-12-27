"""Configuração do aplicativo `marca`."""

from django.apps import AppConfig

PERM_GERENCIAR_MARCA = "marca.gerenciar"


class MarcaConfig(AppConfig):
    name = "marca"
    verbose_name = "Marca"

    def ready(self) -> None:
        """Declara a permissão `marca.gerenciar` ao iniciar, sem concessão automática a setores."""
        from permissoes import public as permissoes

        permissoes.registrar_permissao(
            PERM_GERENCIAR_MARCA,
            "Gerenciar marca",
            "Configurar identidade visual, cores, tema padrão, escudo, símbolo, ícones e estilos do clube.",
        )
