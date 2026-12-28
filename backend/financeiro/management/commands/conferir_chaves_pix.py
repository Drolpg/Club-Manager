from typing import Any

from django.core.management.base import BaseCommand, CommandError

from financeiro.domain.pix import normalizar_e_validar_chave
from financeiro.models import ChavePix


class Command(BaseCommand):
    help = (
        "Confere se as chaves Pix gravadas ainda passam na validação de hoje. Não muda nada e não mostra a "
        "chave: só a quantidade e o identificador das que precisam ser trocadas."
    )

    def handle(self, *args: Any, **options: Any) -> None:
        chaves = list(ChavePix.objects.order_by("criada_em", "id"))
        recusadas = [chave for chave in chaves if not _vale(chave)]
        for chave in recusadas:
            # Só o identificador: a chave pode ser telefone, e-mail ou documento (RNF-13).
            self.stdout.write(f"{chave.id} ({'ativa' if chave.ativa else 'desativada'})")
        if any(chave.ativa for chave in recusadas):
            raise CommandError(
                f"Chaves Pix fora do padrão: {len(recusadas)} de {len(chaves)}. Em “Chaves Pix”, cadastre de "
                "novo, digitando, e desative a antiga."
            )
        self.stdout.write(f"Chaves Pix conferidas: {len(chaves)}. Nenhuma ativa fora do padrão.")


def _vale(chave: ChavePix) -> bool:
    """A gravada já está normalizada: se a validação de hoje recusa ou muda alguma coisa, ela não serve."""
    try:
        return normalizar_e_validar_chave(chave.tipo, chave.chave) == chave.chave
    except ValueError:
        return False
