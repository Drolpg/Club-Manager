#!/usr/bin/env bash
# Grava os segredos, cifrados, no Parameter Store. O que é digitado não aparece na tela, no histórico nem na
# lista de processos. Enter sem digitar mantém o que já existe.
# Uso: bash infra/segredos.sh --perfil <nome>
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

iniciar "$@"
exigir_valor EMAIL_DOS_ALERTAS
confirmar "Vou gravar os segredos do projeto $PROJETO nesta conta." sim

umask 077
mkdir -p "$LOCAL"
# Sobra de uma rodada em que a janela foi fechada à força: teria um segredo em texto.
rm -f "$LOCAL"/segredo.*
TEMPORARIO="$(mktemp "$LOCAL/segredo.XXXXXX")"
trap 'rm -f "$TEMPORARIO"' EXIT

existe() {
  local achado
  achado="$(nuvem ssm describe-parameters --parameter-filters "Key=Name,Values=/$PROJETO/segredos/$1" \
    --query 'length(Parameters)' --output text)"
  [ "$achado" = 1 ]
}

# O terceiro argumento diz se pode trocar um valor existente (true ou false).
gravar() {
  local valor="$2"
  # O servidor escreve os valores entre aspas simples, uma variável por linha.
  case "$valor" in *"'"* | *$'\n'*) falhar "O valor de $1 não pode ter aspas simples nem quebra de linha." ;; esac
  valor="${valor//\\/\\\\}"
  valor="${valor//\"/\\\"}"
  printf '{"Name":"/%s/segredos/%s","Type":"SecureString","Overwrite":%s,"Value":"%s"}' \
    "$PROJETO" "$1" "$3" "$valor" >"$TEMPORARIO"
  nuvem ssm put-parameter --cli-input-json "$(arquivo_da_nuvem "$TEMPORARIO")" >/dev/null
  : >"$TEMPORARIO"
  printf '  %s: gravado.\n' "$1"
}

# Nunca troca uma chave que já existe: a senha do banco vale desde a primeira subida, e trocar a do Django
# encerra as sessões abertas. Se a consulta falhar por engano, a AWS ainda recusa a troca (Overwrite false).
sortear() {
  if existe "$1"; then
    printf '  %s: já existe, mantido.\n' "$1"
  else
    gravar "$1" "$(openssl rand -hex 32 | tr -d '\r\n')" false
  fi
}

# O terceiro argumento, se vier, é a forma que o valor precisa ter.
pedir() {
  local valor="" forma="${3:-.}"
  printf '%s\n> ' "$2"
  read -rs valor || true
  printf '\n'
  valor="${valor%$'\r'}"
  [ -z "$valor" ] || [[ "$valor" =~ $forma ]] || falhar "O valor de $1 não tem a forma esperada. Nada mudou nele."
  if [ -n "$valor" ]; then gravar "$1" "$valor" true; else printf '  %s: sem mudança.\n' "$1"; fi
}

sortear postgres-password
sortear django-secret-key
gravar email-dos-avisos "$EMAIL_DOS_ALERTAS" true
pedir email-url "Servidor de e-mail, na forma smtp://usuario:senha@servidor:587 (no usuário, troque @ por %40):"
pedir remetente "Remetente dos e-mails, na forma Club Manager <endereco>:"
pedir google-client-id "ID de cliente do Google (opcional):"
pedir fcm-conta-de-servico "Conta de serviço do Firebase, o JSON numa linha só (opcional):"
# O servidor só publica o APK assinado com esta chave. O comando que gera o aplicativo mostra a impressão.
pedir impressao-do-aplicativo "Impressão digital (SHA-256) da chave que assina o aplicativo (opcional):" \
  '^([0-9A-Fa-f]{64}|[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){31})$'

existe email-url || printf '\nAVISO: sem o servidor de e-mail, o servidor se recusa a publicar.\n'
printf '\nPronto. Vale a partir da próxima publicação.\n'
