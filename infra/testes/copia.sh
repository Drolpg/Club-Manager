#!/usr/bin/env bash
# Prova, num PostgreSQL igual ao de produção, que a cópia feita com o banco em uso bate com a contagem e restaura.
# Uso: bash infra/testes/copia.sh (precisa do Docker). O contêiner é descartável.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
source infra/servidor/banco.sh

falhar() {
  printf 'ERRO: %s\n' "$*" >&2
  exit 1
}

# O servidor é arm64: a imagem fixada precisa existir para ele.
for imagem in $(sed -n 's/^ *image: \([a-z]*:.*@sha256:.*\)$/\1/p' compose.prod.yaml); do
  plataformas="$(docker buildx imagetools inspect "$imagem")"
  [[ "$plataformas" == *linux/arm64* ]] || falhar "$imagem não tem versão arm64."
done

IMAGEM="$(sed -n 's/^ *image: \(postgres:.*\)$/\1/p' compose.prod.yaml)"
NOME="teste-da-copia-$$"
PASTA="$(mktemp -d)"
trap 'docker rm --force "$NOME" >/dev/null 2>&1 || true; rm -rf "$PASTA"' EXIT
# Banco descartável; não é segredo.
docker run --detach --name "$NOME" -e POSTGRES_USER=teste -e POSTGRES_DB=teste -e POSTGRES_PASSWORD=teste \
  "$IMAGEM" >/dev/null

banco() {
  docker exec -i "$NOME" psql -XAtq -v ON_ERROR_STOP=1 -U teste -d "$1"
}

# Por TCP: o servidor provisório da preparação só atende pelo soquete.
for _ in $(seq 60); do
  if docker exec "$NOME" pg_isready -q -h 127.0.0.1 -U teste; then break; fi
  sleep 1
done
banco teste <<<"
  create table lancamentos (id bigserial primary key, texto text);
  create table vazia (id bigserial primary key);
  insert into lancamentos (texto) select repeat(md5(n::text), 8) from generate_series(1, 300000) n;"

# Alguém usa o sistema durante a cópia inteira.
docker exec --detach "$NOME" sh -c \
  'while :; do psql -Xq -U teste -d teste -c "insert into lancamentos (texto) values (1)"; done'
sleep 1
roteiro_da_copia | banco teste >"$PASTA/banco.dump"
docker exec "$NOME" cat /tmp/contagens.txt >"$PASTA/contagens.txt"
depois="$(banco teste <<<"$CONTAGEM")"
[ "$depois" != "$(cat "$PASTA/contagens.txt")" ] ||
  falhar "Ninguém escreveu durante a cópia: o teste não provou nada."

banco postgres <<<"create database restaurado"
docker exec -i "$NOME" pg_restore -U teste -d restaurado --no-owner --exit-on-error <"$PASTA/banco.dump"
banco restaurado <<<"$CONTAGEM" >"$PASTA/restauradas.txt"
diff "$PASTA/contagens.txt" "$PASTA/restauradas.txt" || falhar "A contagem não bate com a cópia."
[ "$(wc -l <"$PASTA/contagens.txt")" -eq 2 ] || falhar "Faltou tabela na contagem."

# Se o pg_dump falhar, a cópia inteira falha.
if roteiro_da_copia | sed 's/pg_dump -U/pg_dump --opcao-que-nao-existe -U/' | banco teste >/dev/null 2>&1; then
  falhar "O erro do pg_dump passou em silêncio."
fi
echo "Cópia com o banco em uso: contagem igual, e erro do pg_dump percebido."
