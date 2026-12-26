"""Aceita a prestação de contas de zero, com o motivo em texto (RF-076).

A volta falha, sem mudar nada, se já houver uma prestação de zero: ela não cabe na regra antiga.
"""

from decimal import Decimal
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("financeiro", "0005_chave_pix_ativa_sem_repeticao"),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name="prestacaodecontas",
            name="prestacao_valor_positivo",
        ),
        migrations.AddConstraint(
            model_name="prestacaodecontas",
            constraint=models.CheckConstraint(
                condition=models.Q(("valor__gte", Decimal("0.00"))),
                name="prestacao_valor_nao_negativo",
            ),
        ),
        migrations.AddConstraint(
            model_name="prestacaodecontas",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    ("valor__gt", Decimal("0.00")),
                    models.Q(("descricao", ""), _negated=True),
                    _connector="OR",
                ),
                name="prestacao_zero_exige_descricao",
            ),
        ),
    ]
