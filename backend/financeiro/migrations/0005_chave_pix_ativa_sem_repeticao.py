"""A mesma chave Pix não fica ativa duas vezes (RN-031).

Se já houver repetidas, a migração para sem mudar nada: escolher qual fica é decisão do admin.
"""

from django.db import migrations, models


def parar_se_houver_repetidas(apps, schema_editor):
    chaves = apps.get_model("financeiro", "ChavePix").objects.using(schema_editor.connection.alias)
    repetidas = (
        chaves.filter(ativa=True)
        .order_by()
        .values("chave")
        .annotate(vezes=models.Count("id"))
        .filter(vezes__gt=1)
        .count()
    )
    if repetidas:
        # Só a quantidade: a chave pode ser telefone, e-mail ou documento (RNF-13).
        raise RuntimeError(
            f"Chaves Pix ativas repetidas: {repetidas}. Nada foi alterado. No cadastro de chaves Pix, "
            "desative as cópias, deixando uma ativa de cada, e rode a migração de novo."
        )


class Migration(migrations.Migration):

    dependencies = [
        ("financeiro", "0004_orcamento_de_evento"),
    ]

    operations = [
        migrations.RunPython(parar_se_houver_repetidas, migrations.RunPython.noop),
        migrations.AddConstraint(
            model_name="chavepix",
            constraint=models.UniqueConstraint(
                condition=models.Q(("ativa", True)),
                fields=("chave",),
                name="chave_pix_ativa_unica",
            ),
        ),
    ]
