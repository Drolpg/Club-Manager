from django.apps import AppConfig


class KernelConfig(AppConfig):
    name = "kernel"
    verbose_name = "Base técnica"

    def ready(self) -> None:
        # Registra no gerador do contrato a extensão da sessão do site.
        from kernel import contrato  # noqa: F401
