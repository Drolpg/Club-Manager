# Peças dos roteiros que rodam dentro do servidor, como root. Carregado com `source`.
# shellcheck shell=bash
# Nada aqui escreve segredo na saída: ela fica guardada no histórico do Run Command.
set -euo pipefail
umask 077

export HOME=/root
RAIZ=/opt/club-manager
# shellcheck source=/dev/null
source /etc/club-manager.conf # PROJETO e a região
source "$(dirname "${BASH_SOURCE[0]}")/banco.sh"

TEMPORARIA="$(mktemp -d "$RAIZ/tmp.XXXXXX")"
trap 'rm -rf "$TEMPORARIA"' EXIT

falhar() {
  printf 'ERRO: %s\n' "$*" >&2
  exit 1
}

# Publicar, copiar e restaurar nunca rodam ao mesmo tempo.
travar() {
  exec 9>/run/lock/club-manager
  flock --wait "${1:-0}" 9 || falhar "Outra publicação, cópia ou restauração está em andamento."
}

conferir_sha() {
  [[ "$1" =~ ^[0-9a-f]{40}$ ]] || falhar "A versão precisa ser um SHA de 40 caracteres."
}

versao_atual() {
  if [ -L "$RAIZ/atual" ]; then basename "$(readlink "$RAIZ/atual")"; fi
}

# docker compose de uma versão, com os arquivos dela. `atual` só muda quando a versão nova está saudável.
composicao() {
  local pasta="$RAIZ/versoes/$1"
  shift
  docker compose --project-directory "$pasta" --env-file "$RAIZ/segredos.env" --env-file "$pasta/versao.env" \
    -f "$pasta/compose.yaml" -f "$pasta/compose.prod.yaml" "$@"
}

# Uso: preparar_versao <sha> <resumo da api> <resumo do site>
# Traz os arquivos do commit, que o documento de publicação já conferiu estar na branch, e grava o resumo
# (sha256) de cada imagem. As imagens são baixadas só pelo resumo: a etiqueta do registro pode ser regravada.
preparar_versao() {
  local pasta="$RAIZ/versoes/$1" resumo
  for resumo in "$2" "$3"; do
    [[ "$resumo" =~ ^sha256:[0-9a-f]{64}$ ]] || falhar "Resumo de imagem inválido."
  done
  mkdir -p "$pasta"
  if [ ! -f "$pasta/compose.prod.yaml" ]; then
    git --git-dir="$RAIZ/fonte.git" archive "$1" compose.yaml compose.prod.yaml infra/servidor |
      tar -x -C "$pasta"
  fi
  printf 'RESUMO_DA_API=%s\nRESUMO_DO_SITE=%s\n' "$2" "$3" >"$pasta/versao.env"
}

# Uso: resumo_guardado RESUMO_DA_API|RESUMO_DO_SITE <arquivo>. Vazio se não houver.
resumo_guardado() {
  if [ -f "$2" ]; then sed -n "s/^$1=//p" "$2"; fi
}

# --- Parâmetros ----------------------------------------------------------------------------------------------
carregar_parametros() {
  local primeiros outros
  # A AWS aceita até 10 nomes por chamada.
  primeiros="$(aws ssm get-parameters --with-decryption --output json --names \
    "/$PROJETO/config/endereco" "/$PROJETO/config/registro" "/$PROJETO/config/bucket" \
    "/$PROJETO/segredos/postgres-password" "/$PROJETO/segredos/django-secret-key" \
    "/$PROJETO/segredos/email-url" "/$PROJETO/segredos/remetente" \
    "/$PROJETO/segredos/google-client-id" "/$PROJETO/segredos/fcm-conta-de-servico" \
    "/$PROJETO/segredos/email-dos-avisos")"
  outros="$(aws ssm get-parameters --with-decryption --output json --names \
    "/$PROJETO/segredos/impressao-do-aplicativo")"
  PARAMETROS="$(jq -s '{Parameters: (map(.Parameters[]) | unique_by(.Name))}' <<<"$primeiros$outros")"
  ENDERECO="$(parametro config/endereco)"
  BUCKET="$(parametro config/bucket)"
}

parametro() {
  jq -r --arg nome "/$PROJETO/$1" '.Parameters[] | select(.Name == $nome) | .Value' <<<"$PARAMETROS"
}

# Aspas simples: o compose usa o valor como está, sem trocar "$" nem "\n".
linha_do_env() {
  local valor="$2"
  case "$valor" in *"'"* | *$'\n'*) falhar "Valor inválido em $1: tem aspas simples ou quebra de linha." ;; esac
  printf "%s='%s'\n" "$1" "$valor"
}

gravar_env() {
  local obrigatorio remetente
  for obrigatorio in config/registro segredos/postgres-password segredos/django-secret-key \
    segredos/email-url segredos/email-dos-avisos; do
    [ -n "$(parametro "$obrigatorio")" ] || falhar "Falta o parâmetro $obrigatorio. Rode infra/segredos.sh"
  done
  remetente="$(parametro segredos/remetente)"
  {
    linha_do_env REGISTRO "$(parametro config/registro)"
    linha_do_env SITE_ADDRESS "$ENDERECO"
    linha_do_env SITE_URL "https://$ENDERECO"
    # localhost é o endereço da conferência de saúde, de dentro do contêiner.
    linha_do_env DJANGO_ALLOWED_HOSTS "$ENDERECO,localhost"
    linha_do_env POSTGRES_PASSWORD "$(parametro segredos/postgres-password)"
    linha_do_env DJANGO_SECRET_KEY "$(parametro segredos/django-secret-key)"
    linha_do_env EMAIL_URL "$(parametro segredos/email-url)"
    linha_do_env DEFAULT_FROM_EMAIL "${remetente:-Club Manager <nao-responda@$ENDERECO>}"
    linha_do_env GOOGLE_CLIENT_ID "$(parametro segredos/google-client-id)"
    linha_do_env IMPRESSAO_DO_APLICATIVO "$(parametro segredos/impressao-do-aplicativo)"
    linha_do_env FCM_CONTA_DE_SERVICO "$(parametro segredos/fcm-conta-de-servico)"
  } >"$TEMPORARIA/segredos.env"
  chmod 600 "$TEMPORARIA/segredos.env"
  mv "$TEMPORARIA/segredos.env" "$RAIZ/segredos.env"
}

# --- Subir e conferir ----------------------------------------------------------------------------------------
# Espera os contêineres ficarem saudáveis e depois testa o caminho inteiro, com o certificado. Na primeira vez
# o certificado leva um pouco para sair.
subir_versao() {
  composicao "$1" up -d --wait --wait-timeout 300 --remove-orphans && conferir_site
}

conferir_site() {
  local _
  for _ in $(seq 36); do
    if curl -fsS -o /dev/null --max-time 5 --resolve "$ENDERECO:443:127.0.0.1" \
      "https://$ENDERECO/api/v1/health/" 2>/dev/null; then
      return 0
    fi
    sleep 5
  done
  echo "O site não respondeu por HTTPS. O endereço aponta para o IP deste servidor?" >&2
  return 1
}

marcar_atual() {
  ln -sfn "versoes/$1" "$RAIZ/atual"
}

# --- Banco ---------------------------------------------------------------------------------------------------
# Uso: consultar <versão> <banco, ou vazio para o do sistema> <comando SQL>
consultar() {
  # As variáveis entre aspas simples são do contêiner.
  # shellcheck disable=SC2016
  composicao "$1" exec -T db sh -c \
    'exec psql -XAtq -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "${1:-$POSTGRES_DB}" -c "$2"' \
    sh "$2" "$3" </dev/null
}

contar() {
  consultar "$1" "$2" "$CONTAGEM"
}

# Nome do banco do sistema. Só letras minúsculas, números e "_": ele entra em comandos sem aspas.
banco_do_sistema() {
  local nome
  nome="$(consultar "$1" "" "select current_database()")"
  [[ "$nome" =~ ^[a-z_][a-z0-9_]*$ ]] || falhar "Nome de banco inesperado."
  printf '%s' "$nome"
}

# Uso: trocar_bancos <versão> <banco em uso> <banco novo> <nome para guardar o que estava em uso>
# Com a API e o worker parados. As duas trocas de nome valem juntas ou nenhuma vale.
trocar_bancos() {
  consultar "$1" postgres "
    select pg_terminate_backend(pid) from pg_stat_activity where datname in ('$2', '$3')" >/dev/null
  consultar "$1" postgres "
    begin;
    alter database $2 rename to $4;
    alter database $3 rename to $2;
    commit"
}

# --- Contas anonimizadas -------------------------------------------------------------------------------------
# Uma cópia feita antes da anonimização traria a pessoa de volta. Qualquer erro aqui para tudo: uma lista vazia
# por engano faria isso sem ninguém saber.

# Uso: anonimizadas_do_banco <versão>. A lista do banco em uso, na saída.
anonimizadas_do_banco() {
  local tem
  tem="$(consultar "$1" "" "$TEM_ANONIMIZADAS")" || return 1
  case "$tem" in
    0) ;;
    1) consultar "$1" "" "$ANONIMIZADAS" ;;
    *) return 1 ;;
  esac
}

# Uso: juntar_anonimizadas <versão> <arquivo>. Junta a do banco em uso e as de todas as cópias completas. Uma só não
# basta: num servidor novo, o banco e a cópia do dia têm a lista vazia, e só as cópias de antes sabem quem saiu.
juntar_anonimizadas() {
  local pasta="$TEMPORARIA/anonimizadas" somas copia
  rm -rf "$pasta"
  mkdir -p "$pasta/copias"
  anonimizadas_do_banco "$1" >"$pasta/todas.txt" ||
    falhar "Não deu para ler as contas anonimizadas do banco em uso. Nada foi trocado."
  aws s3 cp --recursive --only-show-errors --exclude '*' --include '*/anonimizadas.txt' --include '*/somas.txt' \
    "s3://$BUCKET/backups/" "$pasta/copias" ||
    falhar "Não deu para baixar as contas anonimizadas das cópias. Nada foi trocado."
  # O somas.txt é o último a ser enviado: sem ele, a cópia não terminou.
  for somas in "$pasta"/copias/*/somas.txt; do
    [ -f "$somas" ] || continue
    copia="$(dirname "$somas")"
    # As cópias de antes da anonimização não têm a lista.
    if [ ! -e "$copia/anonimizadas.txt" ] && ! grep -q '[ *]anonimizadas\.txt$' "$somas"; then continue; fi
    (cd "$copia" && grep '[ *]anonimizadas\.txt$' somas.txt | sha256sum --check --quiet) ||
      falhar "A lista de contas anonimizadas da cópia $(basename "$copia") está corrompida. Nada foi trocado."
    cat "$copia/anonimizadas.txt" >>"$pasta/todas.txt"
  done
  sort -u "$pasta/todas.txt" >"$2"
  if grep -qvE "$LINHA_DE_ANONIMIZADA" "$2"; then
    falhar "A lista de contas anonimizadas tem uma linha estragada. Nada foi trocado."
  fi
}

# Uso: no_banco <versão> <banco> <argumentos do manage.py>. O nome do banco só muda nesse contêiner.
no_banco() {
  local versao="$1" banco="$2"
  shift 2
  (
    export POSTGRES_DB="$banco"
    composicao "$versao" run --rm --no-deps -T api python manage.py "$@"
  )
}

exigir_quem_anonimiza() {
  no_banco "$1" "$2" help reaplicar_anonimizacoes </dev/null >/dev/null 2>&1 ||
    falhar "Há contas anonimizadas, e a versão no ar não sabe anonimizá-las de novo. Publique antes uma versão \
mais nova do sistema e restaure com ela no ar. Nada foi trocado."
}

# --- Cópia ---------------------------------------------------------------------------------------------------
# Uso: copiar_banco <versão> <pasta>. Deixa na pasta o banco.dump e o contagens.txt, do mesmo retrato.
copiar_banco() {
  roteiro_da_copia >"$TEMPORARIA/copia.psql"
  # shellcheck disable=SC2016
  composicao "$1" exec -T db sh -c \
    'exec psql -XAtq -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
    <"$TEMPORARIA/copia.psql" >"$2/banco.dump"
  composicao "$1" exec -T db cat /tmp/contagens.txt </dev/null >"$2/contagens.txt"
}

# O banco vai antes dos anexos: como nada é apagado, todo anexo citado no banco copiado está no arquivo. O
# somas.txt é enviado por último; sem ele, a cópia está incompleta.
fazer_copia() {
  local versao="$1" id pasta arquivo
  id="$(date -u +%Y%m%dT%H%M%SZ)"
  pasta="$TEMPORARIA/$id"
  mkdir "$pasta"
  copiar_banco "$versao" "$pasta"
  composicao "$versao" run --rm --no-deps -T api tar -C /app/media -czf - . </dev/null >"$pasta/anexos.tar.gz"
  # Depois do banco: quem foi anonimizado durante a cópia entra na lista, e não o contrário.
  anonimizadas_do_banco "$versao" >"$pasta/anonimizadas.txt" ||
    falhar "Não deu para listar as contas anonimizadas. A cópia não foi guardada."
  printf '%s\n' "$versao" >"$pasta/versao.txt"
  cp "$RAIZ/versoes/$versao/versao.env" "$pasta/imagens.txt"
  (cd "$pasta" &&
    sha256sum banco.dump anexos.tar.gz versao.txt imagens.txt contagens.txt anonimizadas.txt >somas.txt)
  for arquivo in banco.dump anexos.tar.gz versao.txt imagens.txt contagens.txt anonimizadas.txt somas.txt; do
    aws s3 cp --only-show-errors "$pasta/$arquivo" "s3://$BUCKET/backups/$id/$arquivo"
  done
  rm -rf "$pasta"
  touch "$RAIZ/ultima-copia"
  echo "Cópia guardada: $id"
}
