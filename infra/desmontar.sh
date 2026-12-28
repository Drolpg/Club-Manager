#!/usr/bin/env bash
# Apaga uma pilha. A do servidor primeiro; a de alertas por último, dias depois.
# Uso: bash infra/desmontar.sh servidor|alertas --perfil <nome>
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

iniciar "$@"

perguntar() {
  local resposta=""
  printf '\n%s\nPara apagar, digite: %s (Enter mantém)\n> ' "$1" "$2"
  read -r resposta || true
  [ "$resposta" = "$2" ]
}

apagar_pilha() {
  nuvem cloudformation delete-stack --stack-name "$1"
  printf 'Apagando a pilha %s. Leva alguns minutos.\n' "$1"
  nuvem cloudformation wait stack-delete-complete --stack-name "$1" ||
    falhar "A pilha não foi apagada por inteiro. Veja o motivo no console, em CloudFormation, aba Eventos."
}

# O bucket guarda versões: é preciso apagar todas, e as marcas de exclusão, em lotes de até mil.
esvaziar_bucket() {
  local tipo lote
  mkdir -p "$LOCAL"
  lote="$(mktemp "$LOCAL/lote.XXXXXX")"
  for tipo in Versions DeleteMarkers; do
    while :; do
      nuvem s3api list-object-versions --bucket "$1" --no-paginate --output json \
        --query "{Objects: $tipo[].{Key: Key, VersionId: VersionId}, Quiet: \`true\`}" >"$lote"
      grep -q '"Key"' "$lote" || break
      nuvem s3api delete-objects --bucket "$1" --delete "$(arquivo_da_nuvem "$lote")" >/dev/null
    done
  done
  rm -f "$lote"
}

apagar_segredos() {
  local nome
  for nome in postgres-password django-secret-key email-url remetente google-client-id \
    fcm-conta-de-servico email-dos-avisos impressao-do-aplicativo; do
    nuvem ssm delete-parameters --names "/$PROJETO/segredos/$nome" >/dev/null
  done
}

# Nada é apagado sem a cópia mais nova do bucket estar neste computador, inteira.
exigir_copia_baixada() {
  local ultima
  if [ -n "$1" ]; then ultima="$(listar_copias "$1" | tail -n 1)"; else ultima=""; fi
  if [ -z "$ultima" ]; then
    confirmar "Esta conta NÃO tem nenhuma cópia completa. Os dados do sistema vão se perder." "perder os dados"
    return
  fi
  [ -d "$LOCAL/copias/$ultima" ] ||
    falhar "Baixe antes a cópia mais nova: bash infra/copiar.sh --perfil $PERFIL --baixar $ultima"
  conferir_copia_local "$ultima"
}

desmontar_servidor() {
  local situacao instancia bucket
  situacao="$(situacao_da_pilha "$PILHA_DO_SERVIDOR")"
  bucket="$(bucket_das_copias)"
  if [ "$situacao" != INEXISTENTE ]; then
    exigir_copia_baixada "$bucket"
    confirmar "Vou apagar o servidor, o disco com o banco, o IP fixo e as permissões. Não tem volta." \
      "$PILHA_DO_SERVIDOR"
    instancia="$(saida_da_pilha "$PILHA_DO_SERVIDOR" Instancia)"
    if [[ "$instancia" == i-* ]]; then
      nuvem ec2 modify-instance-attribute --instance-id "$instancia" --no-disable-api-termination
    fi
    nuvem cloudformation update-termination-protection --no-enable-termination-protection \
      --stack-name "$PILHA_DO_SERVIDOR" >/dev/null
    apagar_pilha "$PILHA_DO_SERVIDOR"
  fi

  if [ -n "$bucket" ]; then
    if perguntar "As cópias continuam no bucket $bucket. Apagar todas, para sempre?" "apagar copias"; then
      exigir_copia_baixada "$bucket"
      esvaziar_bucket "$bucket"
      nuvem s3api delete-bucket --bucket "$bucket"
      printf 'Bucket apagado.\n'
    fi
  fi
  if perguntar "Os segredos continuam guardados. Apagar?" "apagar segredos"; then
    apagar_segredos
    printf 'Segredos apagados.\n'
  fi

  printf '\nO que ainda existe nesta região, na conta inteira (o ideal é tudo vazio):\n'
  printf 'IPs fixos: '
  nuvem ec2 describe-addresses --query 'Addresses[].PublicIp' --output text
  printf 'Discos: '
  nuvem ec2 describe-volumes --query 'Volumes[].VolumeId' --output text
  printf 'Snapshots: '
  nuvem ec2 describe-snapshots --owner-ids self --query 'Snapshots[].SnapshotId' --output text
  printf '\nDeixe os alertas de pé por mais alguns dias, até a fatura parar de mudar.\n'
}

case "${ARGUMENTOS[0]:-}" in
  servidor) desmontar_servidor ;;
  alertas)
    [ "$(situacao_da_pilha "$PILHA_DO_SERVIDOR")" = INEXISTENTE ] ||
      falhar "O servidor ainda existe. Os alertas são os últimos a sair."
    confirmar "Vou apagar os alertas de custo. Depois disso, ninguém avisa se a conta gastar." \
      "$PILHA_DOS_ALERTAS"
    REGIAO="$REGIAO_DOS_ALERTAS"
    apagar_pilha "$PILHA_DOS_ALERTAS"
    printf 'Pronto.\n'
    ;;
  *) falhar "Diga o que desmontar: servidor ou alertas." ;;
esac
