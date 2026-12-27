#!/usr/bin/env bash
# Prova o roteiro que recomeça sem os lançamentos, do começo ao fim: o servidor é um contêiner com os roteiros
# de verdade, a imagem da API é a deste código e o PostgreSQL é o de produção. Só a AWS é de mentira.
# Uso: bash infra/testes/recomecar.sh (precisa do Docker). Tudo é descartável e tem nome próprio.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
# Os caminhos daqui são de dentro dos contêineres: o Git Bash não pode trocá-los pelos do Windows.
export MSYS_NO_PATHCONV=1
source infra/servidor/banco.sh

MARCA="teste-do-recomeco-$$"
SERVIDOR="$MARCA-servidor"
VERSAO="$(printf 'a%.0s' $(seq 40))"
SAIDAS="$(mktemp)"
limpar() {
  local contentores volumes
  contentores="$(docker ps --all --quiet --filter "label=com.docker.compose.project=$MARCA")"
  # shellcheck disable=SC2086
  docker rm --force --volumes "$SERVIDOR" $contentores >/dev/null 2>&1 || true
  volumes="$(docker volume ls --quiet --filter "label=com.docker.compose.project=$MARCA")"
  # shellcheck disable=SC2086
  if [ -n "$volumes" ]; then docker volume rm $volumes >/dev/null 2>&1 || true; fi
  docker network rm "${MARCA}_default" >/dev/null 2>&1 || true
  docker image rm "$MARCA-api" "$SERVIDOR" >/dev/null 2>&1 || true
  rm -f "$SAIDAS"
}
trap limpar EXIT

falhar() {
  printf 'ERRO: %s\n--- fim da última saída\n' "$*" >&2
  tail -n 60 "$SAIDAS" >&2
  exit 1
}

passo() { printf '\n== %s\n' "$*"; }
no_servidor() { docker exec -i "$SERVIDOR" "$@"; }
gravar() { no_servidor sh -c "cat >'$1'"; }

# --- O servidor de mentira ----------------------------------------------------------------------------------
passo "Montando"
docker build --quiet --tag "$MARCA-api" backend >/dev/null
docker build --quiet --tag "$SERVIDOR" - >/dev/null <<'FIM'
FROM docker:29-cli
RUN apk add --no-cache bash coreutils curl diffutils findutils gawk git jq tar util-linux
FIM
docker run --detach --name "$SERVIDOR" -v /var/run/docker.sock:/var/run/docker.sock \
  --entrypoint sleep "$SERVIDOR" infinity >/dev/null

RAIZ=/opt/club-manager
PASTA="$RAIZ/versoes/$VERSAO"
no_servidor mkdir -p "$PASTA/infra" /opt/s3 /run/lock /opt/computador
docker cp infra/servidor "$SERVIDOR:$PASTA/infra/servidor"
# Sem a pasta com os valores da conta e as cópias baixadas.
tar --exclude=infra/local -cf - infra | no_servidor tar -xf - -C /opt/computador
no_servidor ln -s "versoes/$VERSAO" "$RAIZ/atual"
printf 'PROJETO=club-manager\n' | gravar /etc/club-manager.conf

# O nome do projeto é outro, para nunca encostar no sistema que estiver rodando nesta máquina.
sed "s/^name: .*/name: $MARCA/" compose.yaml | gravar "$PASTA/compose.yaml"
sed -e "s#^    image: .*/club-manager-api@.*#    image: $MARCA-api\n    pull_policy: never#" \
  -e 's#^    image: .*/club-manager-web@.*#    image: caddy:2-alpine#' \
  -e 's/^    ports: !override$/    ports: !override []/' -e '/^      - "\(80\|443\):/d' \
  compose.prod.yaml | gravar "$PASTA/compose.prod.yaml"
zeros="$(printf '0%.0s' $(seq 64))"
printf 'RESUMO_DA_API=sha256:%s\nRESUMO_DO_SITE=sha256:%s\n' "$zeros" "$zeros" | gravar "$PASTA/versao.env"
# Banco descartável; não são segredos.
printf '%s\n' REGISTRO=teste SITE_ADDRESS=teste.invalid SITE_URL=https://teste.invalid \
  DJANGO_ALLOWED_HOSTS=localhost POSTGRES_PASSWORD=teste DJANGO_SECRET_KEY=teste-do-recomeco |
  gravar "$RAIZ/segredos.env"

# A AWS de mentira: o S3 é uma pasta, e o arquivo /opt/s3-fora a derruba. O que o computador do dono manda ao
# servidor só é anotado.
gravar /usr/local/bin/aws <<'FIM'
#!/usr/bin/env bash
set -euo pipefail
while [[ "${1:-}" == --profile || "${1:-}" == --region ]]; do shift 2; done
case "$1 $2" in
  "ssm get-parameters")
    echo '{"Parameters": [{"Name": "/club-manager/config/endereco", "Value": "teste.invalid"},
      {"Name": "/club-manager/config/bucket", "Value": "copias"}]}'
    ;;
  "s3 cp")
    [ ! -e /opt/s3-fora ] || { echo "S3 fora do ar" >&2; exit 1; }
    de="${*: -2:1}" para="${*: -1}"
    de="${de/#s3:\/\//\/opt\/s3\/}" para="${para/#s3:\/\//\/opt\/s3\/}"
    if [[ "$de" == */ ]]; then mkdir -p "$para" && cp -r "$de." "$para"; else
      mkdir -p "$(dirname "$para")" && cp "$de" "$para"
    fi
    ;;
  "sts get-caller-identity") printf '%s\tarn:aws:iam::0:user/teste\n' "$(printf '1%.0s' $(seq 12))" ;;
  "cloudformation describe-stacks") echo i-teste ;;
  "ssm send-command") printf '%s\n' "$*" >>/opt/enviados; echo comando ;;
  "ssm get-command-invocation") case "$*" in *Status*) echo Success ;; esac ;;
  *) echo "Comando inesperado: $*" >&2; exit 1 ;;
esac
FIM
# A conferência do site passa pela API de verdade, sem o proxy.
gravar /usr/local/bin/curl <<FIM
#!/bin/sh
exec docker exec $MARCA-api-1 python -c \\
  "import urllib.request as u; u.urlopen('http://localhost:8000/api/v1/health/')"
FIM
no_servidor chmod +x /usr/local/bin/aws /usr/local/bin/curl

compose() {
  no_servidor docker compose --project-directory "$PASTA" --env-file "$RAIZ/segredos.env" \
    --env-file "$PASTA/versao.env" -f "$PASTA/compose.yaml" -f "$PASTA/compose.prod.yaml" "$@"
}
[ "$(compose config --format json </dev/null | no_servidor jq -r .name)" = "$MARCA" ] ||
  falhar "O teste usaria o projeto errado."
compose up --detach --wait --wait-timeout 180 </dev/null >>"$SAIDAS" 2>&1 || {
  # Sem isto, a falha não diz qual contêiner parou nem por quê.
  compose ps --all </dev/null >>"$SAIDAS" 2>&1
  compose logs --no-color --tail 8 </dev/null >>"$SAIDAS" 2>&1
  falhar "O sistema não subiu."
}

# --- Peças do teste -----------------------------------------------------------------------------------------
# Sem -i: dentro de um laço, ele engoliria as linhas que o laço ainda ia ler.
sql() { docker exec "$MARCA-db-1" psql -XAtq -v ON_ERROR_STOP=1 -U clubmanager -d "$1" -c "$2"; }
contagens() { sql "${1:-clubmanager}" "$CONTAGEM"; }
linhas() { sql clubmanager "select count(*) from $1"; }
bancos() { sql postgres "select datname from pg_database where not datistemplate order by 1"; }
arquivos() { docker exec "$MARCA-api-1" find /app/media -type f | sort; }
inicio_da_api() { docker inspect --format '{{.State.StartedAt}}' "$MARCA-api-1"; }
# Depois de uma falha, a API é religada, e leva alguns segundos para atender.
api_no_ar() {
  local _
  for _ in $(seq 60); do
    if no_servidor curl >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  return 1
}
django() { docker exec -i "$MARCA-api-1" python manage.py shell -v 0; }

rodar() {
  local codigo=0
  no_servidor bash "$RAIZ/atual/infra/servidor/$1" "${@:2}" </dev/null >"$SAIDAS.agora" 2>&1 || codigo=$?
  cat "$SAIDAS.agora" >>"$SAIDAS"
  ULTIMA="$(cat "$SAIDAS.agora")"
  rm -f "$SAIDAS.agora"
  return "$codigo"
}
recomecar() { rodar recomecar.sh "$@"; }
# Uso: recusa <texto que tem de aparecer> <argumentos>. Nada pode ter mudado.
recusa() {
  if recomecar "${@:2}"; then falhar "Devia ter recusado: ${*:2}"; fi
  [[ "$ULTIMA" == *"$1"* ]] || falhar "A recusa não diz '$1'."
  nada_mudou
}
nada_mudou() {
  diff <(contagens) <(printf '%s\n' "$ANTES") || falhar "O banco mudou."
  diff <(bancos) <(printf '%s\n' "$BANCOS") || falhar "Sobrou ou faltou banco."
  diff <(arquivos) <(printf '%s\n' "$ARQUIVOS") || falhar "Os arquivos mudaram."
  api_no_ar || falhar "A API não está no ar."
}
LISTA="$PASTA/infra/servidor/recomeco.txt"
com_a_lista() {
  no_servidor cp "$LISTA" /opt/lista
  no_servidor sed -i "$1" "$LISTA"
  recusa "${@:2}"
  no_servidor cp /opt/lista "$LISTA"
}

passo "Enchendo as tabelas"
CODIGOS="$(django <infra/testes/recomecar_dados.py)" || falhar "Os dados do teste não entraram."
MARCADO="$(sed -n 's/^MARCADO=//p' <<<"$CODIGOS")"
OUTRO="$(sed -n 's/^OUTRO=//p' <<<"$CODIGOS")"
[ -n "$MARCADO" ] && [ -n "$OUTRO" ] || falhar "Faltou o código dos documentos."
ANTES="$(contagens)"
BANCOS="$(bancos)"
ARQUIVOS="$(arquivos)"
vazias="$(sed -n 's/|0$//p' <<<"$ANTES")"
[ -z "$vazias" ] || falhar "Tabela vazia não prova nada: $vazias"
pessoas() {
  sql clubmanager "select md5(string_agg(u::text, '' order by id)) from acesso_usuario u"
  sql clubmanager "select md5(string_agg(c::text, '' order by usuario_id)) from permissoes_classificacao c"
}
PESSOAS="$(pessoas)"

# --- O ensaio e as recusas ----------------------------------------------------------------------------------
passo "Ensaio: nada muda"
inicio="$(inicio_da_api)"
recomecar ensaio "$MARCADO" || falhar "O ensaio falhou."
[[ "$ULTIMA" == *"$MARCADO"* && "$ULTIMA" == *"$OUTRO"* ]] || falhar "O ensaio não listou os documentos."
nada_mudou
[ "$(inicio_da_api)" = "$inicio" ] || falhar "O ensaio parou a API."
[ -z "$(no_servidor ls /opt/s3)" ] || falhar "O ensaio mandou cópia ao S3."

passo "Tabela e tipo de auditoria sem destino param tudo"
sql clubmanager "create table novidade (id int)"
if recomecar ensaio "$MARCADO"; then falhar "Uma tabela nova saiu calada."; fi
[[ "$ULTIMA" == *novidade* ]] || falhar "O roteiro não disse qual é a tabela."
sql clubmanager "drop table novidade"
nada_mudou
com_a_lista '/^auditoria sai cobranca$/d' cobranca ensaio "$MARCADO"
com_a_lista '$ a tabela sai fantasma' fantasma ensaio "$MARCADO"

passo "Documento que não existe, e valer sem dizer quais ficam"
recusa "não existe" valer "$(printf '0%.0s' $(seq 8))-0000-0000-0000-$(printf '0%.0s' $(seq 12))"
recusa "Diga qual documento" valer
[ "$(inicio_da_api)" = "$inicio" ] || falhar "A API parou antes das conferências."

passo "Sem a cópia de segurança, nada é trocado"
no_servidor touch /opt/s3-fora
if recomecar valer "$MARCADO"; then falhar "Trocou sem cópia."; fi
no_servidor rm /opt/s3-fora
nada_mudou

passo "Tabela que fica apontando para uma que sai: o banco novo não fecha"
no_servidor cp "$LISTA" /opt/lista
no_servidor sed -i 's/^tabela fica acesso_usuario$/tabela sai acesso_usuario/' "$LISTA"
if recomecar valer "$MARCADO"; then falhar "Trocou com referência perdida."; fi
no_servidor cp /opt/lista "$LISTA"
nada_mudou

# --- Para valer ---------------------------------------------------------------------------------------------
conferir_recomeco() {
  local tabela antes agora destino vistas=0
  while IFS='|' read -r tabela antes; do
    vistas=$((vistas + 1))
    agora="$(linhas "$tabela")"
    destino="$(sed -n "s/^tabela \([a-z]*\) $tabela\$/\1/p" infra/servidor/recomeco.txt)"
    case "$destino" in
      fica) [ "$agora" = "$antes" ] || falhar "$tabela tinha $antes e ficou com $agora." ;;
      sai) [ "$agora" = 0 ] || falhar "$tabela ainda tem $agora." ;;
    esac
  done <<<"$ANTES"
  [ "$vistas" = "$(grep -c '^tabela ' infra/servidor/recomeco.txt)" ] || falhar "Só $vistas tabelas conferidas."
  [ "$(sql clubmanager "select string_agg(id::text, ',') from comunicacao_documento")" = "$MARCADO" ] ||
    falhar "Não ficou só o documento marcado."
  [ "$(sql clubmanager "select string_agg(documento_id::text, ',') from comunicacao_versaodedocumento")" = \
    "$MARCADO" ] || falhar "Não ficou só a versão do documento marcado."
  [ "$(sql clubmanager "select string_agg(item_tipo, ',' order by item_tipo)
    from auditoria_registrodeauditoria where acao = 'PLANTADA'")" = chave_pix,documento ] ||
    falhar "A auditoria que ficou não é a esperada."
  [ "$(linhas "auditoria_registrodeauditoria where acao = 'SISTEMA_RECOMECADO'")" = 1 ] ||
    falhar "O recomeço não ficou na auditoria."
  [ "$(pessoas)" = "$PESSOAS" ] || falhar "Uma conta ou um cargo mudou."
}

passo "Para valer"
recomecar valer "$MARCADO" || falhar "O recomeço falhou."
conferir_recomeco
GUARDADO="$(sql postgres "select datname from pg_database where datname like 'antes_do_recomeco_%'")"
[ -n "$GUARDADO" ] || falhar "O banco do teste não ficou guardado."
diff <(contagens "$GUARDADO") <(printf '%s\n' "$ANTES") || falhar "O banco guardado não é o de antes."
diff <(arquivos) <(printf '%s\n' "$ARQUIVOS") || falhar "Os arquivos deviam esperar a volta."
api_no_ar || falhar "A API não voltou."
[ "$(docker inspect --format '{{.State.Running}}' "$MARCA-worker-1")" = true ] ||
  falhar "O worker não voltou."
django <<'FIM' || falhar "A senha de antes não entra."
from django.test import Client
dados = {"identificador": "plantado.diretora", "senha": "correta-bateria-grampo"}
cliente = Client(HTTP_HOST="localhost")
resposta = cliente.post("/api/v1/acesso/sessao/", dados, content_type="application/json", secure=True)
assert resposta.status_code == 200, resposta.status_code
FIM
if sql clubmanager "delete from auditoria_registrodeauditoria" 2>/dev/null; then
  falhar "O banco novo deixa apagar a auditoria."
fi
if sql clubmanager "delete from marca_estilodoclube" 2>/dev/null; then
  falhar "O banco novo deixa apagar um estilo."
fi

# --- A volta ------------------------------------------------------------------------------------------------
passo "A volta: restaurar a cópia devolve os lançamentos"
COPIA="$(no_servidor ls /opt/s3/copias/backups | tail -n 1)"
[[ "$(cat "$SAIDAS")" == *"$COPIA"* ]] || falhar "O roteiro não disse qual é a cópia da volta."
rodar restaurar.sh "$COPIA" valer || falhar "A volta falhou."
diff <(contagens) <(printf '%s\n' "$ANTES") || falhar "A volta não trouxe tudo."
diff <(arquivos) <(printf '%s\n' "$ARQUIVOS") || falhar "A volta não trouxe os arquivos."

# --- Apagar o banco guardado --------------------------------------------------------------------------------
passo "Apagar o banco guardado, e só ele"
recomecar valer "$MARCADO" || falhar "O segundo recomeço falhou."
SEGUNDO="$(sql postgres "select max(datname) from pg_database where datname like 'antes_do_recomeco_%'")"
[ "$SEGUNDO" != "$GUARDADO" ] || falhar "O segundo recomeço não guardou o banco."
BANCOS="$(bancos)"
for nome in clubmanager postgres antes_do_recomeco_1 "$SEGUNDO;x"; do
  if recomecar apagar "$nome"; then falhar "Aceitou apagar $nome."; fi
done
diff <(bancos) <(printf '%s\n' "$BANCOS") || falhar "Um nome recusado foi apagado."
recomecar apagar "$SEGUNDO" || falhar "Não apagou o banco guardado."
diff <(bancos) <(grep -vx "$SEGUNDO" <<<"$BANCOS") || falhar "Apagou o banco errado."
conferir_recomeco
esperados="$(sql clubmanager "select '/app/media/' || chave from comunicacao_versaodedocumento
  union select '/app/media/' || chave from marca_ativodemarca order by 1")"
diff <(arquivos) <(sort <<<"$esperados") || falhar "Os arquivos que ficaram não são os do banco em uso."

# --- O computador do dono -----------------------------------------------------------------------------------
passo "Sem a confirmação, o servidor não é chamado"
no_servidor mkdir -p /opt/computador/infra/local
printf 'CONTA=%s\nENDERECO=teste.invalid\n' "$(printf '1%.0s' $(seq 12))" |
  gravar /opt/computador/infra/local/teste.env
do_computador() {
  local codigo=0
  ULTIMA="$(printf '%s\n' "$1" |
    docker exec -i "$SERVIDOR" bash /opt/computador/infra/recomecar.sh --perfil teste "${@:2}" 2>&1)" ||
    codigo=$?
  return "$codigo"
}
enviados() { no_servidor sh -c 'cat /opt/enviados 2>/dev/null || true'; }
for tentativa in "sim --documento $MARCADO --valer" "sim --apagar $GUARDADO" "nao --documento $MARCADO"; do
  # shellcheck disable=SC2086
  if do_computador $tentativa; then falhar "Seguiu sem confirmação: $tentativa"; fi
done
if do_computador teste.invalid --valer; then falhar "Aceitou valer sem dizer os documentos."; fi
if do_computador sim --documento 'x; reboot'; then falhar "Aceitou um código inválido."; fi
[ -z "$(enviados)" ] || falhar "O servidor foi chamado sem confirmação."
do_computador sim --documento "$MARCADO" || falhar "O ensaio não foi pedido: $ULTIMA"
[[ "$(enviados)" == *"servidor/recomecar.sh ensaio $MARCADO"* ]] || falhar "O pedido do ensaio saiu errado."
do_computador teste.invalid --documento "$MARCADO" --valer || falhar "O valer não foi pedido: $ULTIMA"
[[ "$(enviados)" == *"servidor/recomecar.sh valer $MARCADO"* ]] || falhar "O pedido de valer saiu errado."
do_computador "$GUARDADO" --apagar "$GUARDADO" || falhar "O apagar não foi pedido: $ULTIMA"
[[ "$(enviados)" == *"servidor/recomecar.sh apagar $GUARDADO"* ]] || falhar "O pedido de apagar saiu errado."

passo "Nenhum dado pessoal na saída"
if grep -niE 'plantad|exemplo\.invalid|bateria|1199999|1198888' "$SAIDAS"; then
  falhar "A saída do roteiro mostrou um dado."
fi

printf '\nRecomeço provado: ensaio, recusas, troca, volta e limpeza do banco guardado.\n'
