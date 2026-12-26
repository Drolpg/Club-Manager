#!/usr/bin/env bash
# Avisa por e-mail que a cópia diária falhou. Chamado pelo agendador do servidor (OnFailure). Usa o e-mail do
# próprio sistema, sem serviço novo. Se o servidor inteiro parar, nada avisa: por isso há a conferência semanal.
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

VERSAO="$(versao_atual)"
[ -n "$VERSAO" ] || falhar "Ainda não há nenhuma versão publicada."
carregar_parametros
composicao "$VERSAO" run --rm --no-deps -T -e DESTINO="$(parametro segredos/email-dos-avisos)" \
  api python manage.py shell -v 0 -c "
import os
from django.core.mail import send_mail
send_mail(
    'Club Manager: a cópia de segurança falhou',
    'A cópia diária do banco e dos anexos falhou. As cópias antigas vencem com o tempo: '
    'veja o motivo e faça uma cópia, como diz infra/README.md em \"Cópias de segurança\".',
    None,
    [os.environ['DESTINO']],
)" </dev/null
