#!/usr/bin/env bash
# Prova que restaurar uma cópia não traz de volta quem foi anonimizado depois dela: o servidor é um contêiner com
# os roteiros de verdade, a imagem da API é a deste código e o PostgreSQL é o de produção. Só a AWS é de mentira.
# Uso: bash infra/testes/restauracao.sh (precisa do Docker). Tudo é descartável e tem nome próprio.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
# Os caminhos daqui são de dentro dos contêineres: o Git Bash não pode trocá-los pelos do Windows.
export MSYS_NO_PATHCONV=1

MARCA="teste-da-restauracao-$$"
SERVIDOR="$MARCA-servidor"
# A versão que estava no ar na hora da cópia e a que está agora. A imagem é a mesma: muda só o nome.
DA_COPIA="$(printf 'a%.0s' $(seq 40))"
NO_AR="$(printf 'b%.0s' $(seq 40))"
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
  rm -f "$SAIDAS" "$SAIDAS.agora"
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
no_servidor mkdir -p /opt/s3 /run/lock
printf 'PROJETO=club-manager\n' | gravar /etc/club-manager.conf
zeros="$(printf '0%.0s' $(seq 64))"
for versao in "$DA_COPIA" "$NO_AR"; do
  pasta="$RAIZ/versoes/$versao"
  no_servidor mkdir -p "$pasta/infra"
  docker cp infra/servidor "$SERVIDOR:$pasta/infra/servidor"
  # O nome do projeto é outro, para nunca encostar no sistema que estiver rodando nesta máquina.
  sed "s/^name: .*/name: $MARCA/" compose.yaml | gravar "$pasta/compose.yaml"
  sed -e "s#^    image: .*/club-manager-api@.*#    image: $MARCA-api\n    pull_policy: never#" \
    -e 's#^    image: .*/club-manager-web@.*#    image: caddy:2-alpine#' \
    -e 's/^    ports: !override$/    ports: !override []/' -e '/^      - "\(80\|443\):/d' \
    compose.prod.yaml | gravar "$pasta/compose.prod.yaml"
  printf 'RESUMO_DA_API=sha256:%s\nRESUMO_DO_SITE=sha256:%s\n' "$zeros" "$zeros" | gravar "$pasta/versao.env"
done
no_servidor ln -s "versoes/$DA_COPIA" "$RAIZ/atual"
# Banco descartável; não são segredos.
printf '%s\n' REGISTRO=teste SITE_ADDRESS=teste.invalid SITE_URL=https://teste.invalid \
  DJANGO_ALLOWED_HOSTS=localhost POSTGRES_PASSWORD=teste DJANGO_SECRET_KEY=teste-da-restauracao |
  gravar "$RAIZ/segredos.env"

# A AWS de mentira: o S3 é uma pasta.
gravar /usr/local/bin/aws <<'FIM'
#!/usr/bin/env bash
set -euo pipefail
case "$1 $2" in
  "ssm get-parameters")
    echo '{"Parameters": [{"Name": "/club-manager/config/endereco", "Value": "teste.invalid"},
      {"Name": "/club-manager/config/bucket", "Value": "copias"}]}'
    ;;
  "s3 cp")
    de="${*: -2:1}" para="${*: -1}"
    de="${de/#s3:\/\//\/opt\/s3\/}" para="${para/#s3:\/\//\/opt\/s3\/}"
    if [[ "$de" == */ ]]; then mkdir -p "$para" && cp -r "$de." "$para"; else
      mkdir -p "$(dirname "$para")" && cp "$de" "$para"
    fi
    ;;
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
  local pasta="$RAIZ/versoes/$DA_COPIA"
  no_servidor docker compose --project-directory "$pasta" --env-file "$RAIZ/segredos.env" \
    --env-file "$pasta/versao.env" -f "$pasta/compose.yaml" -f "$pasta/compose.prod.yaml" "$@"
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
sql() { docker exec "$MARCA-db-1" psql -XAtq -v ON_ERROR_STOP=1 -U clubmanager -d "$1" -c "$2"; }
bancos() { sql postgres "select datname from pg_database where not datistemplate order by 1"; }
django() { docker exec -i "$MARCA-api-1" python manage.py shell -v 0; }
migrar() { docker exec "$MARCA-api-1" python manage.py migrate -v 0 "$@" >>"$SAIDAS" 2>&1; }
pessoas() { sql clubmanager "select md5(string_agg(u::text, '' order by id)) from acesso_usuario u"; }
conta() { sql clubmanager "select $1 from acesso_usuario where id = '$BIA'"; }
versao_atual() { no_servidor readlink "$RAIZ/atual"; }
por_no_ar() { no_servidor ln -sfn "versoes/$1" "$RAIZ/atual"; }
# Depois de uma falha, a API é religada, e leva alguns segundos para atender.
api_no_ar() {
  local _
  for _ in $(seq 60); do
    if no_servidor curl >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  return 1
}

rodar() {
  local codigo=0
  no_servidor bash "$RAIZ/atual/infra/servidor/$1" "${@:2}" </dev/null >"$SAIDAS.agora" 2>&1 || codigo=$?
  cat "$SAIDAS.agora" >>"$SAIDAS"
  ULTIMA="$(cat "$SAIDAS.agora")"
  return "$codigo"
}
copiar() {
  # O código da cópia vai até os segundos.
  sleep 1
  rodar copiar.sh || falhar "A cópia falhou."
  COPIA="$(sed -n 's/^Cópia guardada: //p' <<<"$ULTIMA")"
  [ -n "$COPIA" ] || falhar "O roteiro não disse qual é a cópia."
}
# Como as cópias feitas antes de a lista existir.
tirar_a_lista() {
  no_servidor rm "/opt/s3/copias/backups/$1/anonimizadas.txt"
  no_servidor sed -i '/anonimizadas\.txt$/d' "/opt/s3/copias/backups/$1/somas.txt"
}
# Quem entra com a senha de antes. Uso: entra <nome de usuário>
entra() {
  django <<FIM
from django.test import Client
dados = {"identificador": "$1", "senha": "correta-bateria-grampo"}
resposta = Client(HTTP_HOST="localhost").post(
    "/api/v1/acesso/sessao/", dados, content_type="application/json", secure=True
)
raise SystemExit(0 if resposta.status_code == 200 else 1)
FIM
}
conferir_anonimizada() {
  [ "$(conta "nome like 'Diretor removido %' and email like '%@anonimizado.invalid' and telefone = ''
    and google_sub is null and not admin and situacao = 'INATIVO'")" = t ] || falhar "A pessoa voltou."
  [ "$(conta anonimizado_em)" = "$QUANDO" ] || falhar "A data da anonimização mudou."
  [ "$(sql clubmanager "select count(*) from acesso_sessaodoaplicativo
    where usuario_id = '$BIA' and (encerrada_em is null or modelo <> 'Aparelho removido')")" = 0 ] ||
    falhar "O aparelho da pessoa voltou."
  [ "$(sql clubmanager "select count(*) from auditoria_registrodeauditoria
    where acao = 'ANONIMIZACAO_REAPLICADA' and item_id = '$BIA' and ator_id is null and dados = '{}'
      and justificativa = ''")" = 1 ] || falhar "A anonimização refeita não ficou certa na auditoria."
  if entra plantado.bia; then falhar "A pessoa ainda entra."; fi
  entra plantado.caio || falhar "Quem não foi anonimizado deixou de entrar."
  [ "$(versao_atual)" = "versoes/$NO_AR" ] || falhar "Subiu a versão da cópia, que pode não saber anonimizar."
  api_no_ar || falhar "A API não voltou."
}

passo "Três contas, e uma cópia feita por uma versão que ainda não anonimizava"
BIA="$(django <<'FIM' | tail -n 1
import uuid
from django.db import transaction
from acesso.models import ModoDeEntrada, Situacao, Usuario
from acesso.services import sessao_do_aplicativo, usuarios

SENHA = "correta-bateria-grampo"
DOMINIO = "plantado.example"
with transaction.atomic():
    usuarios.criar_admin(nome="Plantada Ana", nome_de_usuario="plantado.ana", email=f"ana@{DOMINIO}",
                         telefone="11999990000", senha=SENHA)
    for apelido in ("bia", "caio"):
        conta = usuarios.criar_usuario(
            nome=f"Plantada {apelido}", nome_de_usuario=f"plantado.{apelido}", email=f"{apelido}@{DOMINIO}",
            telefone="11988887777", senha=SENHA, situacao=Situacao.ATIVO)
        sessao_do_aplicativo.abrir(usuario=conta, instalacao_id=uuid.uuid4(), plataforma="ANDROID",
                                   modelo="Aparelho plantado", modo=ModoDeEntrada.SENHA)
    bia = Usuario.objects.get(nome_de_usuario="plantado.bia")
    Usuario.objects.filter(pk=bia.pk).update(google_sub="google-plantado")
print(bia.id)
FIM
)" || falhar "Os dados do teste não entraram."
[[ "$BIA" =~ ^[0-9a-f-]{36}$ ]] || falhar "Faltou o ID da conta."
migrar acesso 0006 || falhar "A migração não voltou."
copiar
ANTIGA="$COPIA"
[ "$(no_servidor cat "/opt/s3/copias/backups/$ANTIGA/anonimizadas.txt" | wc -c)" -eq 0 ] ||
  falhar "Sem a coluna, a lista devia sair vazia."
tirar_a_lista "$ANTIGA"
migrar || falhar "A migração não voltou a ser aplicada."
por_no_ar "$NO_AR"
BANCOS="$(bancos)"

# --- Sem ninguém anonimizado --------------------------------------------------------------------------------
passo "Ninguém anonimizado: a cópia antiga volta como sempre, com a versão dela"
rodar restaurar.sh "$ANTIGA" valer || falhar "A restauração falhou."
[ "$(versao_atual)" = "versoes/$DA_COPIA" ] || falhar "Não subiu a versão da cópia."
[[ "$ULTIMA" != *nonimiza* ]] || falhar "Falou de anonimização sem ninguém anonimizado."
entra plantado.bia || falhar "A pessoa devia entrar."
por_no_ar "$NO_AR"

passo "Uma cópia em que anonimizar falha"
sql clubmanager "create function plantada() returns trigger language plpgsql as
    \$\$ begin raise exception 'plantado %', old.nome; end \$\$;
  create trigger plantada before update on acesso_usuario for each row execute function plantada()"
copiar
COM_DEFEITO="$COPIA"
sql clubmanager "drop trigger plantada on acesso_usuario; drop function plantada()"

# --- Com uma conta anonimizada ------------------------------------------------------------------------------
passo "Anonimizando pela rota"
django <<FIM || falhar "A conta não foi anonimizada."
from django.test import Client

cliente = Client(HTTP_HOST="localhost")


def enviar(rota, **dados):
    resposta = cliente.post(f"/api/v1/acesso/{rota}", dados, content_type="application/json", secure=True)
    assert resposta.status_code == 200, (rota, resposta.status_code)


SENHA = "correta-bateria-grampo"
enviar("sessao/", identificador="plantado.ana", senha=SENHA)
enviar("usuarios/$BIA/desativar/")
enviar("usuarios/$BIA/anonimizar/", pedido_em="2026-03-09", nome_de_usuario="plantado.bia", senha=SENHA)
FIM
QUANDO="$(conta anonimizado_em)"
[ -n "$QUANDO" ] || falhar "Faltou a data."
PESSOAS="$(pessoas)"
BANCOS="$(bancos)"
nada_mudou() {
  [ "$(pessoas)" = "$PESSOAS" ] || falhar "Uma conta mudou."
  diff <(bancos) <(printf '%s\n' "$BANCOS") || falhar "Sobrou ou faltou banco."
  [ "$(versao_atual)" = "versoes/$NO_AR" ] || falhar "A versão mudou."
  api_no_ar || falhar "A API não está no ar."
}

passo "Ensaio: diz quantas e não muda nada"
rodar restaurar.sh "$ANTIGA" ensaio || falhar "O ensaio falhou."
[[ "$ULTIMA" == *"se a cópia as tiver: 1."* ]] || falhar "O ensaio não disse quantas."
nada_mudou

passo "Se anonimizar falha, o banco novo não entra no ar"
if rodar restaurar.sh "$COM_DEFEITO" valer; then falhar "Trocou os bancos com a pessoa de volta."; fi
[[ "$ULTIMA" == *"não foram anonimizadas de novo"* ]] || falhar "A recusa não diz o motivo."
nada_mudou

passo "Para valer: a cópia volta, e a pessoa não"
rodar restaurar.sh "$ANTIGA" valer || falhar "A restauração falhou."
conferir_anonimizada

passo "Num servidor novo, só uma cópia de antes sabe quem foi"
copiar
[ "$(no_servidor cat "/opt/s3/copias/backups/$COPIA/anonimizadas.txt" | cut -d '|' -f 1)" = "$BIA" ] ||
  falhar "A cópia não levou a lista."
# A marca é a única coisa que liga o banco à anonimização: sem ela, ele não sabe de nada.
sql clubmanager "update acesso_usuario set anonimizado_em = null"
# A cópia do dia do servidor novo: a mais nova de todas, e com a lista vazia.
copiar
[ "$(no_servidor cat "/opt/s3/copias/backups/$COPIA/anonimizadas.txt" | wc -c)" -eq 0 ] ||
  falhar "A lista devia sair vazia."
rodar restaurar.sh "$ANTIGA" valer || falhar "A restauração falhou."
conferir_anonimizada

passo "Nenhum dado pessoal na saída"
if grep -niE 'plantad|bateria|1199999|1198888' "$SAIDAS"; then
  falhar "A saída do roteiro mostrou um dado."
fi

printf '\nRestauração provada: sem anonimizados, ensaio, falha, cópia antiga e servidor novo.\n'
