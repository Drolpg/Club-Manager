from django.apps import AppConfig


class AcessoConfig(AppConfig):
    name = "acesso"
    verbose_name = "Acesso"

    def ready(self) -> None:
        # Registra no gerador do contrato a extensão do token do app.
        from acesso.http import contrato  # noqa: F401
