#!/usr/bin/env bash
# Prova, com o Caddyfile de verdade, que o APK só sai com a sessão conferida pela API, que ele chega inteiro e
# continua de onde parou, que o arquivo não abre por fora, e que o teto maior vale só na rota que o recebe.
# Uso: bash infra/testes/aplicativo.sh (precisa do Docker). Os contêineres são descartáveis.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

MARCA="teste-do-aplicativo-$$"
PASTA="$(mktemp -d)"
limpar() {
  docker rm --force "$MARCA-api" "$MARCA-web" >/dev/null 2>&1 || true
  docker network rm "$MARCA" >/dev/null 2>&1 || true
  rm -rf "$PASTA"
}
trap limpar EXIT

falhar() {
  printf 'ERRO: %s\n' "$*" >&2
  docker logs "$MARCA-web" >&2 || true
  exit 1
}

mkdir -p "$PASTA/site" "$PASTA/arquivos"
echo pagina >"$PASTA/site/index.html"
head -c 35000000 /dev/urandom >"$PASTA/arquivos/versao.apk"
chmod -R a+rX "$PASTA"

docker network create "$MARCA" >/dev/null
docker run --detach --name "$MARCA-api" --network "$MARCA" --network-alias api \
  -v "$PWD/infra/testes/api_do_aplicativo.py:/api.py:ro" python:3.14-slim python /api.py >/dev/null
# A memória é a do compose.prod.yaml.
docker run --detach --name "$MARCA-web" --network "$MARCA" --memory 128m -p 127.0.0.1::8080 \
  -v "$PWD/frontend/Caddyfile:/etc/caddy/Caddyfile:ro" -v "$PASTA/site:/srv:ro" \
  -v "$PASTA/arquivos:/aplicativo:ro" caddy:2-alpine >/dev/null
SITE="http://$(docker port "$MARCA-web" 8080/tcp)"
VERSOES="$SITE/api/v1/aplicativo/versoes"
URL="$VERSOES/1/arquivo/"
OUTRA="$SITE/api/v1/teste/"

for _ in $(seq 30); do
  if curl -fs -o /dev/null --max-time 5 -b sessao=1 "$OUTRA"; then break; fi
  sleep 1
done

codigo="$(curl -s -o "$PASTA/negado" -w '%{http_code}' "$URL")"
[ "$codigo" = 401 ] || falhar "Sem sessão, a resposta foi $codigo."
[ "$(cat "$PASTA/negado")" = entre ] || falhar "Sem sessão, saiu outra coisa além da recusa da API."

curl -fsS -D "$PASTA/cabecalhos" -o "$PASTA/baixado" -b sessao=1 "$URL"
cmp -s "$PASTA/baixado" "$PASTA/arquivos/versao.apk" || falhar "O arquivo baixado não é igual ao guardado."
for esperado in 'content-type: application/vnd.android.package-archive' \
  'content-disposition: attachment; filename="club-manager-1.2.0.apk"' \
  'cache-control: private, no-store' 'x-content-type-options: nosniff'; do
  grep -qiF "$esperado" "$PASTA/cabecalhos" || falhar "Falta no download: $esperado"
done
if grep -qi '^x-accel-redirect' "$PASTA/cabecalhos"; then falhar "O caminho interno saiu na resposta."; fi

codigo="$(curl -s -o "$PASTA/resto" -w '%{http_code}' -b sessao=1 -r 34000000- "$URL")"
[ "$codigo" = 206 ] || falhar "Continuar um download interrompido respondeu $codigo."
cmp -s "$PASTA/resto" <(tail -c 1000000 "$PASTA/arquivos/versao.apk") || falhar "A continuação veio errada."

for caminho in /versao.apk /aplicativo/versao.apk /api/v1/aplicativo/versao.apk; do
  curl -s -o "$PASTA/porfora" "$SITE$caminho"
  [ "$(stat -c %s "$PASTA/porfora")" -lt 1000 ] || falhar "O arquivo abriu por fora, em $caminho"
done

links="$(curl -s -o "$PASTA/links" -w '%{http_code} %{content_type}' "$SITE/.well-known/assetlinks.json")"
[ "$links" = "200 application/json" ] || falhar "O assetlinks.json respondeu $links."
[ "$(cat "$PASTA/links")" = "[]" ] || falhar "O assetlinks.json não veio da API."

# Vinte pessoas baixando devagar: a API só atende a conferência de cada uma, e o resto do sistema responde.
for _ in $(seq 20); do
  curl -s -o /dev/null -b sessao=1 --limit-rate 10M "$URL" &
done
sleep 1
tempo="$(curl -fsS -o /dev/null -w '%{time_total}' --max-time 5 -b sessao=1 "$OUTRA")" ||
  falhar "Com 20 downloads em andamento, outra rota não respondeu."
wait
pico="$(docker exec "$MARCA-api" python -c \
  'from urllib.request import urlopen; print(urlopen("http://localhost:8000/pico/").read().decode())')"
printf 'Outra rota durante 20 downloads: %s s. Pedidos juntos na API: %s\n' "$tempo" "$pico"
[ "$pico" -lt 20 ] || falhar "Os downloads ocuparam a API."

enviar() {
  curl -s -o /dev/null -w '%{http_code}' --max-time 60 -F "arquivo=@$1" "$2" || true
}
head -c 60000000 /dev/zero >"$PASTA/maior"
head -c 61000000 /dev/zero >"$PASTA/grande"
head -c 7000000 /dev/zero >"$PASTA/anexo"
[ "$(enviar "$PASTA/maior" "$VERSOES/")" = 200 ] || falhar "Um arquivo de 60 MB foi recusado."
codigo="$(enviar "$PASTA/grande" "$VERSOES/")"
[ "$codigo" != 200 ] || falhar "Um arquivo de 61 MB passou."
printf 'Arquivo de 61 MB: %s\n' "$codigo"
codigo="$(enviar "$PASTA/anexo" "$OUTRA")"
[ "$codigo" != 200 ] || falhar "O teto maior vazou para as outras rotas."
[ "$(docker inspect -f '{{.State.OOMKilled}} {{.RestartCount}}' "$MARCA-web")" = "false 0" ] ||
  falhar "O proxy ficou sem memória."

echo "O arquivo só sai com sessão, pelo proxy, e o teto maior vale só na rota dele."
