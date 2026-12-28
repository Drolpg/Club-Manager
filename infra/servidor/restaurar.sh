#!/usr/bin/env bash
# Restaura uma cópia. Uso: restaurar.sh <cópia> ensaio|valer
# ensaio: banco temporário, compara a contagem das tabelas, confere os anexos e apaga tudo.
# valer: o banco atual é guardado com outro nome, e não apagado; os anexos da cópia são acrescentados.
# As contas anonimizadas depois da cópia são anonimizadas de novo antes de o banco restaurado entrar no ar.
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

COPIA="${1:-}"
MODO="${2:-}"
[[ "$COPIA" =~ ^[0-9]{8}T[0-9]{6}Z$ ]] || falhar "Nome de cópia inválido."
case "$MODO" in ensaio | valer) ;; *) falhar "Diga ensaio ou valer." ;; esac

travar
INICIO=$SECONDS
VERSAO="$(versao_atual)"
[ -n "$VERSAO" ] || falhar "Publique uma versão antes de restaurar."
carregar_parametros

PASTA="$TEMPORARIA/copia"
mkdir "$PASTA"
aws s3 cp --recursive --only-show-errors "s3://$BUCKET/backups/$COPIA/" "$PASTA"
[ -f "$PASTA/somas.txt" ] || falhar "A cópia $COPIA não existe ou está incompleta."
(cd "$PASTA" && sha256sum --check --quiet somas.txt) || falhar "A cópia $COPIA está corrompida."
VERSAO_DA_COPIA="$(cat "$PASTA/versao.txt")"
conferir_sha "$VERSAO_DA_COPIA"

# Os nomes só têm letras minúsculas, números e "_".
MARCA="$(date -u +%Y%m%d%H%M%S)"
NOVO="restaurado_$MARCA"
composicao "$VERSAO" up -d --wait db
consultar "$VERSAO" postgres "create database $NOVO"
PARADO=nao
# Se algo falhar antes da troca, o banco temporário sai e o que estava no ar volta.
largar_novo() {
  consultar "$VERSAO" postgres "drop database if exists $NOVO" >/dev/null 2>&1 || true
  if [ "$PARADO" = sim ]; then composicao "$VERSAO" start api worker || true; fi
  rm -rf "$TEMPORARIA"
}
trap largar_novo EXIT

# Um erro de carga mostra a linha com o dado, e a saída daqui fica no histórico do Run Command: o erro vai para
# um arquivo que só o root lê.
ERRO="$RAIZ/erro-da-restauracao.log"
# shellcheck disable=SC2016
composicao "$VERSAO" exec -T db sh -c \
  'exec pg_restore -U "$POSTGRES_USER" -d "$1" --no-owner --exit-on-error' sh "$NOVO" \
  <"$PASTA/banco.dump" 2>"$ERRO" ||
  falhar "O banco da cópia não carregou. O motivo está no servidor, em $ERRO (pode ter dados)."
rm -f "$ERRO"

contar "$VERSAO" "$NOVO" >"$TEMPORARIA/contagens.txt"
if ! diff "$PASTA/contagens.txt" "$TEMPORARIA/contagens.txt"; then
  # A contagem e a cópia saíram do mesmo retrato do banco: diferença é defeito, não uso do sistema.
  falhar "A contagem das tabelas não bate ('<' é a cópia, '>' é o banco restaurado). Nada foi trocado."
fi
gzip --test "$PASTA/anexos.tar.gz"
ANEXOS="$(tar -tzf "$PASTA/anexos.tar.gz" | grep -vc '/$' || true)"
echo "Tabelas conferidas: $(wc -l <"$TEMPORARIA/contagens.txt"). Anexos na cópia: $ANEXOS."

LISTA="$TEMPORARIA/lista.txt"
juntar_anonimizadas "$VERSAO" "$LISTA"
QUANTAS="$(cut -d '|' -f 1 "$LISTA" | sort -u | wc -l)"

if [ "$MODO" = ensaio ]; then
  [ "$QUANTAS" -eq 0 ] || echo "Contas que seriam anonimizadas de novo, se a cópia as tiver: $QUANTAS."
  echo "Ensaio certo, em $((SECONDS - INICIO)) segundos. Nada do sistema mudou."
  exit 0
fi

ATUAL="$(banco_do_sistema "$VERSAO")"
GUARDADO="antes_$MARCA"
if [ "$QUANTAS" -eq 0 ]; then
  preparar_versao "$VERSAO_DA_COPIA" "$(resumo_guardado RESUMO_DA_API "$PASTA/imagens.txt")" \
    "$(resumo_guardado RESUMO_DO_SITE "$PASTA/imagens.txt")"
  composicao "$VERSAO_DA_COPIA" pull --quiet
else
  exigir_quem_anonimiza "$VERSAO" "$NOVO"
fi

echo "Parando a API e o worker"
PARADO=sim
composicao "$VERSAO" stop api worker

# De novo, com a API parada: alguém pode ter sido anonimizado desde a primeira leitura.
juntar_anonimizadas "$VERSAO" "$LISTA"
VERSAO_QUE_SOBE="$VERSAO_DA_COPIA"
if [ -s "$LISTA" ]; then
  # Com a versão no ar, e não com a da cópia, que pode não saber anonimizar. Antes dos anexos e da troca: se
  # falhar, o banco novo sai e nada mudou. Os avisos aos outros módulos esperam na fila até o worker voltar.
  exigir_quem_anonimiza "$VERSAO" "$NOVO"
  echo "Anonimizando de novo as contas anonimizadas depois da cópia"
  no_banco "$VERSAO" "$NOVO" migrate --noinput </dev/null >/dev/null 2>"$ERRO" ||
    falhar "O banco da cópia não foi atualizado. Nada foi trocado. O motivo está no servidor, em $ERRO."
  no_banco "$VERSAO" "$NOVO" reaplicar_anonimizacoes <"$LISTA" 2>"$ERRO" ||
    falhar "As contas não foram anonimizadas de novo. Nada foi trocado. O motivo está no servidor, em $ERRO."
  rm -f "$ERRO"
  VERSAO_QUE_SOBE="$VERSAO"
fi

composicao "$VERSAO" run --rm --no-deps -T api tar -C /app/media -xzf - <"$PASTA/anexos.tar.gz"
trocar_bancos "$VERSAO" "$ATUAL" "$NOVO" "$GUARDADO"
PARADO=nao

echo "Subindo a versão $VERSAO_QUE_SOBE"
marcar_atual "$VERSAO_QUE_SOBE"
subir_versao "$VERSAO_QUE_SOBE" ||
  falhar "Os dados foram restaurados, mas o sistema não respondeu. O banco anterior está guardado: $GUARDADO"
echo "Restaurada $COPIA em $((SECONDS - INICIO)) segundos. O banco anterior ficou guardado como $GUARDADO."
