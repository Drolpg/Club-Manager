#!/usr/bin/env bash
# Cria ou atualiza uma pilha, depois de mostrar as mudanças e pedir confirmação.
# Uso: bash infra/subir.sh alertas|servidor --perfil <nome>
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

iniciar "$@"
ALVO="${ARGUMENTOS[0]:-}"
if [ "$ALVO" = servidor ]; then
  alertas_de_pe ||
    falhar "Os alertas de custo não existem nesta conta. Primeiro: bash infra/subir.sh alertas --perfil $PERFIL"
fi
preparar_pilha "$ALVO"
if [ "$ALVO" = servidor ]; then
  confirmar "O e-mail de teste dos alertas chegou na caixa de entrada?" chegou
fi

criar_previa
if [ "$HA_MUDANCAS" = nao ]; then
  printf '\nNada a mudar na pilha %s.\n' "$PILHA"
  exit 0
fi
# Se a pessoa desistir, a prévia não fica para trás.
trap 'descartar_previa' EXIT
confirmar "Aplicar estas mudanças na conta acima? Recursos criados podem gastar crédito." "$PILHA"
trap - EXIT

nuvem cloudformation execute-change-set --stack-name "$PILHA" --change-set-name "$PREVIA"
if [ "$PILHA_NOVA" = sim ]; then espera=stack-create-complete; else espera=stack-update-complete; fi
printf 'Aplicando. Leva alguns minutos.\n'
nuvem cloudformation wait "$espera" --stack-name "$PILHA" ||
  falhar "A pilha não terminou bem. Veja o motivo no console, em CloudFormation, $PILHA, aba Eventos."

if [ "$ALVO" = servidor ]; then
  nuvem cloudformation update-termination-protection --enable-termination-protection \
    --stack-name "$PILHA" >/dev/null
  # Uma atualização nunca troca nem apaga o servidor (e o disco dele) ou o bucket.
  nuvem cloudformation set-stack-policy --stack-name "$PILHA" --stack-policy-body '{"Statement":[
    {"Effect":"Allow","Action":"Update:*","Principal":"*","Resource":"*"},
    {"Effect":"Deny","Action":["Update:Replace","Update:Delete"],"Principal":"*",
     "Resource":["LogicalResourceId/Servidor","LogicalResourceId/Copias"]}]}'
fi

printf '\nPronto. Situação: %s\n' "$(situacao_da_pilha "$PILHA")"
if [ "$ALVO" = servidor ]; then
  nuvem cloudformation describe-stacks --stack-name "$PILHA" \
    --query 'Stacks[0].Outputs[].[OutputKey,OutputValue,Description]' --output table
  printf 'Próximos passos: infra/README.md, a partir de "Apontar o endereço".\n'
fi
