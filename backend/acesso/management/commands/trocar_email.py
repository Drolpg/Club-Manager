from typing import Any

from django.core.management.base import BaseCommand, CommandError, CommandParser

from acesso.services import correcao
from kernel.errors import BusinessError


def _visivel(texto: str) -> str:
    """Um nome antigo pode ter um comando de terminal, que esconderia de quem é a conta."""
    return "".join(letra if letra.isprintable() else "?" for letra in texto)


class Command(BaseCommand):
    help = (
        "Pede a troca do e-mail de quem perdeu a senha e o e-mail antigo. Confirme antes, fora do sistema, "
        "quem é a pessoa: o link enviado ao endereço novo não pede a senha. O comando mostra de quem é a "
        "conta e pede o nome de usuário de novo antes de gravar. O endereço é pedido na tela e nunca é "
        "aceito por argumento, para não ficar no histórico do terminal."
    )

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument("nome_de_usuario")

    def handle(self, *args: Any, **options: Any) -> None:
        try:
            conta = correcao.conta_para_trocar_pelo_servidor(options["nome_de_usuario"])
            self.stdout.write(f"Conta de: {_visivel(conta.nome)}\nE-mail atual: {_visivel(conta.email)}")
            email = input("E-mail novo: ")
            # Um erro de digitação entregaria a conta a um estranho: aqui não há senha que o segure.
            if email != input("E-mail novo (de novo): "):
                raise CommandError("Os endereços não conferem. Nada foi pedido.")
            # A conta errada também seria entregue: quem abre o link não vê de quem ela é.
            de_novo = input("Se é a conta desta pessoa, digite o nome de usuário dela de novo: ")
            if de_novo.strip().lower() != conta.nome_de_usuario.lower():
                raise CommandError("O nome de usuário não confere. Nada foi pedido.")
            correcao.pedir_troca_pelo_servidor(nome_de_usuario=conta.nome_de_usuario, email=email)
        except BusinessError as erro:
            motivo = " ".join(erro.details["email"]) if erro.details else erro.message
            raise CommandError(f"{motivo} Nada foi pedido.") from None

        self.stdout.write(
            self.style.SUCCESS(
                "Troca pedida. O link vai para o endereço novo e vale por 24 horas; o antigo é avisado. Se a "
                "mensagem não chegar, rode o comando de novo."
            )
        )
