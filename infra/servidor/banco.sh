# Comandos do banco usados pela cópia e pela restauração. Só definições: infra/testes/copia.sh também carrega.
# shellcheck shell=bash

# "tabela|linhas" de cada tabela: só números, nenhum dado.
CONTAGEM="select table_name, (xpath('/row/n/text()', query_to_xml(
    format('select count(*) as n from %I.%I', table_schema, table_name), false, true, '')))[1]::text
  from information_schema.tables
  where table_schema = 'public' and table_type = 'BASE TABLE'
  order by table_name;"

# "ID|data" de cada conta anonimizada, e nada da pessoa. Um banco anterior à anonimização não tem a coluna. A
# data vai inteira e em UTC, para ser a mesma ao anonimizar de novo.
TEM_ANONIMIZADAS="select count(*) from information_schema.columns
  where table_schema = 'public' and table_name = 'acesso_usuario' and column_name = 'anonimizado_em'"
ANONIMIZADAS="select id || '|' ||
    to_char(anonimizado_em at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.US') || '+00:00'
  from acesso_usuario where anonimizado_em is not null order by id"
LINHA_DE_ANONIMIZADA='^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\|[0-9]{4}(-[0-9]{2}){2}T[0-9:]{8}\.[0-9]{6}\+00:00$'

# Roteiro do psql que escreve a cópia na saída e a contagem em /tmp/contagens.txt, dentro do contêiner. As duas
# leem o mesmo retrato do banco: com o site no ar, a contagem bate com a cópia, e a restauração confia nela.
roteiro_da_copia() {
  cat <<FIM
begin transaction isolation level repeatable read read only;
select pg_export_snapshot() as retrato \gset
\setenv RETRATO :retrato
\o /tmp/contagens.txt
$CONTAGEM
\o
\! pg_dump -U "\$POSTGRES_USER" -d "\$POSTGRES_DB" -Fc --snapshot="\$RETRATO"
\if :SHELL_ERROR
  \warn 'pg_dump falhou'
  select 1/0;
\endif
commit;
FIM
}
