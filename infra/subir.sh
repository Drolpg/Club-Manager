#!/usr/bin/env bash
# Cria ou atualiza uma pilha, depois de mostrar as mudanças e pedir confirmação.
# Uso: bash infra/subir.sh alertas|servidor --perfil <nome>
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

# Uma atualização nunca troca nem apaga o servidor (e o disco dele) ou o bucket.
POLITICA='{"Statement":[
  {"Effect":"Allow","Action":"Update:*","Principal":"*","Resource":"*"},
  {"Effect":"Deny","Action":["Update:Replace","Update:Delete"],"Principal":"*",
   "Resource":["LogicalResourceId/Servidor","LogicalResourceId/Copias"]}]}'

# Liga as duas proteções da pilha do servidor e confere que ficaram ligadas.
proteger() {
  local ativa politica
  nuvem cloudformation update-termination-protection --enable-termination-protection \
    --stack-name "$PILHA" >/dev/null
  nuvem cloudformation set-stack-policy --stack-name "$PILHA" --stack-policy-body "$POLITICA"
  ativa="$(nuvem cloudformation describe-stacks --stack-name "$PILHA" \
    --query 'Stacks[0].EnableTerminationProtection' --output text)"
  politica="$(nuvem cloudformation get-stack-policy --stack-name "$PILHA" \
    --query StackPolicyBody --output text)"
  [[ "$ativa" == [Tt]rue && "$politica" == *Update:Replace*LogicalResourceId/Servidor* ]] ||
    falhar "A proteção da pilha $PILHA não ficou ligada. Rode este roteiro de novo antes de qualquer mudança."
  printf 'Proteção da pilha: ligada e conferida.\n'
}

# O CI poderia pedir uma versão antiga do documento, com as regras antigas. Só a atual fica.
apagar_documentos_antigos() {
  local documento padrao ultima versao versoes
  documento="$(saida_da_pilha "$PILHA" Documento)"
  read -r padrao ultima <<<"$(nuvem ssm describe-document --name "$documento" \
    --query 'Document.[DefaultVersion,LatestVersion]' --output text)"
  # Se a mais nova não fosse a padrão, apagar as outras apagaria a certa.
  [[ -n "$padrao" && "$padrao" == "$ultima" ]] ||
    falhar "A versão em uso do documento $documento não é a mais nova. Confira em Systems Manager, Documents."
  versoes="$(nuvem ssm list-document-versions --name "$documento" \
    --query 'DocumentVersions[?IsDefaultVersion==`false`].DocumentVersion' --output text)"
  for versao in $versoes; do
    [[ "$versao" =~ ^[0-9]+$ ]] || continue
    nuvem ssm delete-document --name "$documento" --document-version "$versao"
    printf 'Versão antiga do documento de publicação apagada: %s\n' "$versao"
  done
}

iniciar "$@"
ALVO="${ARGUMENTOS[0]:-}"
if [ "$ALVO" = servidor ]; then
  alertas_de_pe ||
    falhar "Os alertas de custo não existem nesta conta. Primeiro: bash infra/subir.sh alertas --perfil $PERFIL"
fi
preparar_pilha "$ALVO"
if [ "$ALVO" = servidor ]; then
  confirmar "O e-mail de teste dos alertas chegou na caixa de entrada?" chegou
  confirmar "O ambiente do GitHub já existe, com aprovador, e só aceita a branch main e as tags v*?" travado
fi

criar_previa
if [ "$HA_MUDANCAS" = sim ]; then
  # Se a pessoa desistir, a prévia não fica para trás.
  trap 'descartar_previa' EXIT
  confirmar "Aplicar estas mudanças na conta acima? Recursos criados podem gastar crédito." "$PILHA"
  # Numa pilha que já existe, a proteção vem antes da mudança.
  if [ "$ALVO" = servidor ] && [ "$PILHA_NOVA" = nao ]; then proteger; fi
  trap - EXIT

  nuvem cloudformation execute-change-set --stack-name "$PILHA" --change-set-name "$PREVIA"
  if [ "$PILHA_NOVA" = sim ]; then espera=stack-create-complete; else espera=stack-update-complete; fi
  printf 'Aplicando. Leva alguns minutos.\n'
  nuvem cloudformation wait "$espera" --stack-name "$PILHA" ||
    falhar "Não vi a pilha terminar. Veja no console (CloudFormation, $PILHA, Eventos) e, se ela terminou
bem, rode este roteiro de novo: é ele que liga a proteção."
else
  printf '\nNada a mudar na pilha %s.\n' "$PILHA"
fi

# Também quando não há mudança: a rodada anterior pode ter parado antes daqui.
if [ "$ALVO" = servidor ]; then
  proteger
  apagar_documentos_antigos
fi

printf '\nPronto. Situação: %s\n' "$(situacao_da_pilha "$PILHA")"
if [ "$ALVO" = servidor ]; then
  nuvem cloudformation describe-stacks --stack-name "$PILHA" \
    --query 'Stacks[0].Outputs[].[OutputKey,OutputValue,Description]' --output table
  printf 'Próximos passos: infra/README.md, a partir de "Apontar o endereço".\n'
fi
