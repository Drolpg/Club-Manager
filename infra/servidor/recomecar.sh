#!/usr/bin/env bash
# Recomeça sem os lançamentos do teste: ficam os usuários, as configurações e os documentos marcados.
# Uso: recomecar.sh ensaio [<documento>…]            monta o banco novo ao lado, confere, mostra e apaga
#      recomecar.sh valer <documento>…|nenhum        faz a cópia, monta, confere e troca os bancos
#      recomecar.sh apagar <banco guardado>          apaga o banco do teste e os arquivos que só ele cita
# Nada é apagado do banco em uso: ele é guardado com outro nome. O que fica está em recomeco.txt.
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"
# As listas são comparadas em ordem de byte, seja qual for o idioma do servidor.
export LC_ALL=C

MODO="${1:-}"
case "$MODO" in ensaio | valer | apagar) shift ;; *) falhar "Diga ensaio, valer ou apagar." ;; esac
LISTA="$(dirname "${BASH_SOURCE[0]}")/recomeco.txt"
COMECO_DO_NOME=antes_do_recomeco_

travar
INICIO=$SECONDS
VERSAO="$(versao_atual)"
[ -n "$VERSAO" ] || falhar "Ainda não há nenhuma versão publicada."
composicao "$VERSAO" up -d --wait db

# Uso: da_lista tabela|auditoria|anexo <destino>. Um nome por linha, em ordem.
da_lista() { awk -v tipo="$1" -v destino="$2" '$1 == tipo && $2 == destino { print $3 }' "$LISTA" | sort; }

# Os nomes de um tipo da lista como texto do SQL: {a,b}
em_sql() { da_lista "$1" "$2" | paste -sd, -; }

# Uso: caminhos_dos_arquivos <banco>. Só os que têm a forma que o sistema grava: pasta/nome.extensão.
# Uma coluna que o banco não tem é pulada: o guardado pode ser de uma versão anterior.
caminhos_dos_arquivos() {
  local coluna partes=""
  for coluna in $(consultar "$VERSAO" "$1" "select table_name || '.' || column_name
      from information_schema.columns where table_schema = 'public'" | sort |
    comm -12 - <(da_lista anexo coluna)); do
    partes+="${partes:+ union }select ${coluna#*.} as caminho from ${coluna%%.*}"
  done
  [ -n "$partes" ] || falhar "Nenhuma coluna de arquivo no banco $1."
  consultar "$VERSAO" "$1" "select caminho from ($partes) c
    where caminho ~ '^[a-z0-9_-]+/[A-Za-z0-9_-]+\.[a-z0-9]+\$'" | sort -u
}

# --- Apagar o banco guardado --------------------------------------------------------------------------------
apagar_guardado() {
  local guardado="$1" apagados
  [[ "$guardado" =~ ^${COMECO_DO_NOME}[0-9]{14}$ ]] || falhar "Este não é o nome de um banco guardado."
  [ "$(consultar "$VERSAO" postgres "select count(*) from pg_database where datname = '$guardado'")" = 1 ] ||
    falhar "O banco $guardado não existe."
  caminhos_dos_arquivos "$guardado" >"$TEMPORARIA/do-guardado.txt"
  caminhos_dos_arquivos "" >"$TEMPORARIA/em-uso.txt"
  # Os arquivos vão antes: se parar no meio, repetir o comando termina o trabalho.
  comm -23 "$TEMPORARIA/do-guardado.txt" "$TEMPORARIA/em-uso.txt" >"$TEMPORARIA/sobras.txt"
  # shellcheck disable=SC2016
  apagados="$(composicao "$VERSAO" run --rm --no-deps -T api sh -c 'n=0
    while read -r caminho; do
      if [ -f "/app/media/$caminho" ]; then rm "/app/media/$caminho" || exit 1; n=$((n + 1)); fi
    done
    echo "$n"' <"$TEMPORARIA/sobras.txt")"
  consultar "$VERSAO" postgres "drop database $guardado"
  echo "Apagados: o banco $guardado e $apagados arquivos que só ele citava."
}

if [ "$MODO" = apagar ]; then
  apagar_guardado "${1:-}"
  exit 0
fi

# --- Conferências, antes de mexer em qualquer coisa ---------------------------------------------------------
# Uso: conferir_destinos tabela|auditoria <arquivo com os nomes do banco>
conferir_destinos() {
  local sem_destino
  awk -v tipo="$1" '$1 == tipo { print $3 }' "$LISTA" | sort >"$TEMPORARIA/lista.txt"
  sem_destino="$(sort "$2" | comm -23 - "$TEMPORARIA/lista.txt" | paste -sd' ' -)"
  [ -z "$sem_destino" ] ||
    falhar "Sem destino em recomeco.txt ($1): $sem_destino. Decida se fica ou sai antes de recomeçar."
}

[ -z "$(awk '!/^#/ && NF && !(NF == 3 && (($1 ~ /^(tabela|auditoria)$/ && $2 ~ /^(fica|sai|parte)$/) ||
  ($1 == "anexo" && $2 == "coluna")))' "$LISTA")" ] || falhar "Linha inválida em recomeco.txt."

consultar "$VERSAO" "" "select case table_schema when 'public' then '' else table_schema || '.' end
    || table_name from information_schema.tables where table_type = 'BASE TABLE'
    and table_schema not in ('pg_catalog', 'information_schema')" >"$TEMPORARIA/tabelas.txt"
conferir_destinos tabela "$TEMPORARIA/tabelas.txt"
fantasmas="$(sort "$TEMPORARIA/tabelas.txt" | comm -13 - "$TEMPORARIA/lista.txt" | paste -sd' ' -)"
[ -z "$fantasmas" ] || falhar "Está em recomeco.txt e não existe no banco: $fantasmas."

# Uso: conferir_auditoria <banco>. No ensaio, um tipo novo pode surgir até a cópia: por isso roda duas vezes.
conferir_auditoria() {
  consultar "$VERSAO" "$1" "select distinct item_tipo from auditoria_registrodeauditoria" \
    >"$TEMPORARIA/tipos.txt"
  conferir_destinos auditoria "$TEMPORARIA/tipos.txt"
}
conferir_auditoria ""

NENHUM=nao
if [ "${1:-}" = nenhum ] && [ $# -eq 1 ]; then
  NENHUM=sim
  shift
fi
MARCADOS=""
for documento in "$@"; do
  [[ "$documento" =~ ^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$ ]] || falhar "Código de documento inválido."
  [ "$(consultar "$VERSAO" "" "select count(*) from comunicacao_documento where id = '$documento'")" = 1 ] ||
    falhar "O documento $documento não existe."
  MARCADOS+="${MARCADOS:+,}$documento"
done
# Só código, tipo, data e versões: o título pode trazer o nome de alguém.
echo "Documentos (o código é o fim do endereço da página):"
consultar "$VERSAO" "" "select '  ' || id || '  ' || tipo || '  ' || to_char(criado_em, 'YYYY-MM-DD')
    || '  versões: ' || versao_atual
    || case when id = any('{$MARCADOS}'::uuid[]) then '  FICA' else '  sai' end
  from comunicacao_documento order by criado_em"
if [ "$MODO" = valer ] && [ -z "$MARCADOS" ] && [ "$NENHUM" = nao ] &&
  [ "$(consultar "$VERSAO" "" "select count(*) from comunicacao_documento")" != 0 ]; then
  falhar "Diga qual documento fica, ou que nenhum fica."
fi

# A regra de cada tabela que fica em parte.
regra_da_parte() {
  case "$1" in
    comunicacao_documento) echo "id = any('{$MARCADOS}'::uuid[])" ;;
    comunicacao_versaodedocumento) echo "documento_id = any('{$MARCADOS}'::uuid[])" ;;
    auditoria_registrodeauditoria)
      echo "item_tipo = any('{$(em_sql auditoria fica)}')
        or (item_tipo = any('{$(em_sql auditoria parte)}') and item_id = any('{$MARCADOS}'::uuid[]))"
      ;;
    *) falhar "A tabela $1 fica em parte, e não há regra para ela." ;;
  esac
}
for tabela in $(da_lista tabela parte); do regra_da_parte "$tabela" >/dev/null; done

# --- O banco novo -------------------------------------------------------------------------------------------
MARCA="$(date -u +%Y%m%d%H%M%S)"
NOVO="recomeco_$MARCA"
GUARDADO="$COMECO_DO_NOME$MARCA"
ATUAL="$(banco_do_sistema "$VERSAO")"
PARADO=nao
# Se algo falhar antes da troca, o banco novo sai e o que estava no ar volta.
largar_novo() {
  consultar "$VERSAO" postgres "drop database if exists $NOVO" >/dev/null 2>&1 || true
  if [ "$PARADO" = sim ]; then composicao "$VERSAO" start api worker || true; fi
  rm -rf "$TEMPORARIA"
}
trap largar_novo EXIT

COPIA=""
if [ "$MODO" = valer ]; then
  carregar_parametros
  echo "Parando a API e o worker"
  PARADO=sim
  composicao "$VERSAO" stop api worker
  echo "Copiando o banco e os anexos"
  fazer_copia "$VERSAO" | tee "$TEMPORARIA/copia.txt"
  COPIA="$(sed -n 's/^Cópia guardada: //p' "$TEMPORARIA/copia.txt")"
  [ -n "$COPIA" ] || falhar "A cópia de segurança não foi feita."
fi

copiar_banco "$VERSAO" "$TEMPORARIA"
consultar "$VERSAO" postgres "create database $NOVO"

# Um erro de carga mostra a linha com o dado: ele vai para um arquivo que só o root lê.
ERRO="$RAIZ/erro-do-recomeco.log"
# Uso: carregar <opções do pg_restore>
carregar() {
  # shellcheck disable=SC2016
  composicao "$VERSAO" exec -T db sh -c \
    'banco="$1"; shift; exec pg_restore -U "$POSTGRES_USER" -d "$banco" --no-owner --exit-on-error "$@"' \
    sh "$NOVO" "$@" <"$TEMPORARIA/banco.dump" 2>"$ERRO" ||
    falhar "O banco novo não carregou, e nada foi trocado. Motivo, no servidor: $ERRO (pode ter dados)."
}

# O índice da cópia, sem os dados das tabelas que saem.
composicao "$VERSAO" exec -T db pg_restore --list <"$TEMPORARIA/banco.dump" >"$TEMPORARIA/indice.txt"
da_lista tabela sai >"$TEMPORARIA/saem.txt"
awk 'NR == FNR { sai[$1]; next } !($4 == "TABLE" && $5 == "DATA" && $7 in sai)' \
  "$TEMPORARIA/saem.txt" "$TEMPORARIA/indice.txt" |
  composicao "$VERSAO" exec -T db sh -c 'cat >/tmp/recomeco.indice'

carregar --section=pre-data
carregar --section=data --use-list=/tmp/recomeco.indice
conferir_auditoria "$NOVO"
# As travas e as chaves estrangeiras só chegam no passo seguinte: aqui se escolhem as linhas, neste banco que
# ainda não está em uso. Depois, uma referência perdida impede o banco novo de fechar.
for tabela in $(da_lista tabela parte); do
  regra="$(regra_da_parte "$tabela")"
  printf '%s|%s\n' "$tabela" "$(consultar "$VERSAO" "$NOVO" "select count(*) from $tabela where $regra")" \
    >>"$TEMPORARIA/partes.txt"
  consultar "$VERSAO" "$NOVO" "delete from $tabela where ($regra) is not true"
done
carregar --section=post-data
rm -f "$ERRO"

# --- Conferir -----------------------------------------------------------------------------------------------
contar "$VERSAO" "$NOVO" >"$TEMPORARIA/depois.txt"
awk -F'|' '
  FILENAME == ARGV[1] { split($0, item, " "); if (item[1] == "tabela") destino[item[3]] = item[2]; next }
  FILENAME == ARGV[2] { parte[$1] = $2; next }
  FILENAME == ARGV[3] { antes[$1] = $2; next }
  {
    esperado = destino[$1] == "fica" ? antes[$1] : destino[$1] == "parte" ? parte[$1] : 0
    certo = ($1 in antes) && ($1 in destino) && $2 == esperado
    if (!certo) erros++
    printf "%-40s %-6s %8d %8d%s\n", $1, destino[$1], antes[$1], $2, certo ? "" : "  <- ERRADO"
    vistas++
  }
  BEGIN { printf "%-40s %-6s %8s %8s\n", "Tabela", "", "antes", "depois" }
  END { exit (erros > 0 || vistas != length(antes)) }' \
  "$LISTA" "$TEMPORARIA/partes.txt" "$TEMPORARIA/contagens.txt" "$TEMPORARIA/depois.txt" ||
  falhar "A contagem não bate. Nada foi trocado."

# Pelos catálogos, e não pelo texto do pg_dump: ao recarregar, o PostgreSQL reescreve a mesma regra de outro
# jeito. Um gatilho desligado também conta como diferença.
ESTRUTURA="
  select 'coluna', table_name, column_name,
    data_type || ' ' || is_nullable || ' ' || coalesce(column_default, '')
    from information_schema.columns where table_schema = 'public'
  union all
  select 'restrição', conrelid::regclass::text, conname, contype::text || convalidated::text
    from pg_constraint where connamespace = 'public'::regnamespace
  union all
  select 'índice', indrelid::regclass::text, indexrelid::regclass::text, indisunique::text || indisvalid::text
    from pg_index join pg_class on pg_class.oid = indexrelid where relnamespace = 'public'::regnamespace
  union all
  select 'função', proname, md5(prosrc), '' from pg_proc where pronamespace = 'public'::regnamespace
  union all
  select 'gatilho', tgrelid::regclass::text, tgname, tgenabled::text || md5(pg_get_triggerdef(oid))
    from pg_trigger where not tgisinternal"
estrutura() { consultar "$VERSAO" "$1" "$ESTRUTURA" | sort; }
estrutura "$ATUAL" >"$TEMPORARIA/estrutura-atual.txt"
estrutura "$NOVO" >"$TEMPORARIA/estrutura-nova.txt"
cmp -s "$TEMPORARIA/estrutura-atual.txt" "$TEMPORARIA/estrutura-nova.txt" ||
  falhar "A estrutura do banco novo é diferente da atual. Nada foi trocado."

caminhos_dos_arquivos "" >"$TEMPORARIA/antes.txt"
caminhos_dos_arquivos "$NOVO" >"$TEMPORARIA/ficam.txt"
# shellcheck disable=SC2016
FALTAM="$(composicao "$VERSAO" run --rm --no-deps -T api sh -c 'n=0
  while read -r caminho; do [ -f "/app/media/$caminho" ] || n=$((n + 1)); done
  echo "$n"' <"$TEMPORARIA/ficam.txt")"
echo "Estrutura igual, com as mesmas travas."
echo "Arquivos: $(wc -l <"$TEMPORARIA/antes.txt") antes, $(wc -l <"$TEMPORARIA/ficam.txt") depois."
if [ "$FALTAM" != 0 ]; then
  echo "ATENÇÃO: $FALTAM arquivos do que fica não estão no disco. Já faltavam antes."
fi

if [ "$MODO" = ensaio ]; then
  echo "Ensaio certo, em $((SECONDS - INICIO)) segundos. Nada do sistema mudou."
  exit 0
fi

# --- Trocar -------------------------------------------------------------------------------------------------
consultar "$VERSAO" "$NOVO" "insert into auditoria_registrodeauditoria
    (id, ator_id, acao, item_tipo, item_id, justificativa, dados, criado_em)
  values (uuidv7(), null, 'SISTEMA_RECOMECADO', 'sistema', uuidv7(), '',
    '{\"copia\": \"$COPIA\", \"banco_guardado\": \"$GUARDADO\"}', now());
  analyze"
trocar_bancos "$VERSAO" "$ATUAL" "$NOVO" "$GUARDADO"
PARADO=nao

echo "Subindo o sistema com o banco novo"
subir_versao "$VERSAO" ||
  falhar "Os bancos foram trocados, mas o sistema não respondeu. Para voltar, restaure a cópia $COPIA."
echo "Recomeçado em $((SECONDS - INICIO)) segundos. Todos precisam entrar de novo."
echo "Para voltar atrás, restaure a cópia $COPIA. O banco do teste está guardado como $GUARDADO."
