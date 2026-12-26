from django.contrib.postgres.operations import UnaccentExtension
from django.db import migrations


class Migration(migrations.Migration):
    """A extensão que faz a busca das listas ignorar acento (RF-172). Reverter a remove, sem tocar em dado."""

    dependencies = [
        ("kernel", "0001_chave_de_idempotencia"),
    ]

    operations = [
        UnaccentExtension(),
    ]
