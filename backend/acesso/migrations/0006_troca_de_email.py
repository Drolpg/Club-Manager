import uuid

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('acesso', '0005_telefone_opcional'),
    ]

    operations = [
        migrations.CreateModel(
            name='TrocaDeEmail',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid7, editable=False, primary_key=True, serialize=False)),
                ('pedida_em', models.DateTimeField()),
                ('expira_em', models.DateTimeField()),
                ('encerrada_em', models.DateTimeField(blank=True, null=True)),
                ('situacao', models.CharField(choices=[('PENDENTE', 'Pendente'), ('CONFIRMADA', 'Confirmada'), ('CANCELADA', 'Cancelada'), ('VENCIDA', 'Vencida')], default='PENDENTE', max_length=10)),
                ('email_novo', models.EmailField(blank=True, default='', max_length=254)),
                ('email_anterior', models.EmailField(blank=True, default='', max_length=254)),
                ('pedida_por', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='+', to=settings.AUTH_USER_MODEL)),
                ('usuario', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='trocas_de_email', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'ordering': ('-pedida_em', '-id'),
                'constraints': [models.UniqueConstraint(condition=models.Q(('situacao', 'PENDENTE')), fields=('usuario',), name='troca_de_email_uma_pendente'), models.CheckConstraint(condition=models.Q(models.Q(('situacao', 'PENDENTE'), models.Q(('email_novo', ''), _negated=True)), models.Q(models.Q(('situacao', 'PENDENTE'), _negated=True), ('email_novo', '')), _connector='OR'), name='troca_de_email_endereco_so_pendente')],
            },
        ),
        migrations.AlterField(
            model_name='sessaodoaplicativo',
            name='motivo_do_encerramento',
            field=models.CharField(blank=True, choices=[('SAIDA', 'Saída'), ('ENCERRADA_PELO_USUARIO', 'Encerrada pelo usuário'), ('ENCERRADA_PELO_ADMIN', 'Encerrada pelo admin'), ('SENHA_REDEFINIDA', 'Senha redefinida'), ('USUARIO_DESATIVADO', 'Usuário desativado'), ('NOVO_LOGIN_NA_INSTALACAO', 'Novo login na instalação'), ('LIMITE_DE_SESSOES', 'Limite de sessões'), ('PRAZO_SEM_USO', 'Prazo sem uso'), ('EMAIL_ALTERADO', 'E-mail alterado')], default='', max_length=30),
        ),
    ]
