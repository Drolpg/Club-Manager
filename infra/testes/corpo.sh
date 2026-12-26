#!/usr/bin/env bash
# Prova, com o Caddyfile de verdade, que o maior anexo passa, que um corpo maior não chega inteiro à API, que o
# envio lento de quem não entrou espera no proxy, e que o arquivo do site que não existe mais responde 404.
# Uso: bash infra/testes/corpo.sh (precisa do Docker). Os contêineres são descartáveis.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

MARCA="teste-do-corpo-$$"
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

mkdir -p "$PASTA/site/assets"
echo pagina >"$PASTA/site/index.html"
echo script >"$PASTA/site/assets/novo.js"
chmod -R a+rX "$PASTA"

docker network create "$MARCA" >/dev/null
docker run --detach --name "$MARCA-api" --network "$MARCA" --network-alias api \
  -v "$PWD/infra/testes/api_de_mentira.py:/api.py:ro" python:3.14-slim python /api.py >/dev/null
docker run --detach --name "$MARCA-web" --network "$MARCA" -p 127.0.0.1::8080 \
  -v "$PWD/frontend/Caddyfile:/etc/caddy/Caddyfile:ro" -v "$PASTA/site:/srv:ro" caddy:2-alpine >/dev/null
SITE="http://$(docker port "$MARCA-web" 8080/tcp)"
URL="$SITE/api/v1/teste/"
ABERTA="$SITE/api/v1/acesso/teste/"

# Escreve só o código da resposta; 000 se a conexão for cortada no meio.
enviar() {
  curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$@" "$URL" || true
}

for _ in $(seq 30); do
  if [ "$(enviar --data pronto)" = 200 ]; then break; fi
  sleep 1
done

# O maior envio legítimo: um anexo de 5 MiB, com 64 KiB de campos junto.
head -c $((5 * 1024 * 1024)) /dev/zero >"$PASTA/anexo"
head -c $((64 * 1024)) /dev/zero | tr '\0' a >"$PASTA/campo"
head -c 7000000 /dev/zero >"$PASTA/grande"
codigo="$(enviar -F "arquivo=@$PASTA/anexo" -F "conteudo=<$PASTA/campo")"
[ "$codigo" = 200 ] || falhar "O maior anexo foi recusado: $codigo"

codigo="$(enviar --data-binary "@$PASTA/grande")"
[ "$codigo" != 200 ] || falhar "Um corpo de 7 MB passou."
printf 'Corpo de 7 MB: %s\n' "$codigo"
codigo="$(enviar -H 'Transfer-Encoding: chunked' --data-binary "@$PASTA/grande")"
[ "$codigo" != 200 ] || falhar "Um corpo de 7 MB, sem tamanho declarado, passou."
printf 'Corpo de 7 MB, sem tamanho declarado: %s\n' "$codigo"

maior="$(docker logs "$MARCA-api" 2>/dev/null | sed -n 's/^inteiro //p' | sort -n | tail -n 1)"
[ "$maior" -gt $((5 * 1024 * 1024)) ] || falhar "O maior anexo não chegou inteiro: $maior"
[ "$maior" -lt 6000000 ] || falhar "Um corpo de $maior bytes chegou inteiro à API."
[ "$(enviar --data depois)" = 200 ] || falhar "O proxy não respondeu depois dos envios grandes."

chegadas() {
  docker logs "$MARCA-api" 2>/dev/null | grep -c '^chegou /api/v1/acesso/' || true
}

# Um corpo de 40 KB a 8 KB por segundo: no meio do envio, a API ainda não pode ter sido chamada.
head -c 40960 /dev/zero >"$PASTA/lento"
curl -s -o /dev/null --max-time 20 --limit-rate 8K --data-binary "@$PASTA/lento" "$ABERTA" &
sleep 2
[ "$(chegadas)" = 0 ] || falhar "O envio lento chegou à API antes de terminar."
wait $! || falhar "O envio lento não foi aceito depois de terminar."
[ "$(chegadas)" = 1 ] || falhar "O envio lento não chegou à API depois de terminar."

resposta="$(curl -s -i "$SITE/assets/novo.js")"
grep -qi '^cache-control: .*immutable' <<<"$resposta" || falhar "O arquivo do site não pode ser guardado."
codigo="$(curl -s -o /dev/null -w '%{http_code}' "$SITE/assets/antigo.js")"
[ "$codigo" = 404 ] || falhar "Um arquivo que não existe mais respondeu $codigo."
codigo="$(curl -s -o /dev/null -w '%{http_code}' "$SITE/convite/qualquer")"
[ "$codigo" = 200 ] || falhar "Um endereço do site respondeu $codigo."

echo "O maior anexo passa, e o corpo grande é recusado."
