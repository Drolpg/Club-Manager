from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('acesso', '0006_troca_de_email'),
    ]

    operations = [
        migrations.AddField(
            model_name='usuario',
            name='anonimizado_em',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddConstraint(
            model_name='usuario',
            constraint=models.CheckConstraint(condition=models.Q(('anonimizado_em__isnull', True), models.Q(('admin', False), ('google_sub__isnull', True), ('situacao', 'INATIVO'), ('telefone', '')), _connector='OR'), name='usuario_anonimizado_sem_dado'),
        ),
    ]
