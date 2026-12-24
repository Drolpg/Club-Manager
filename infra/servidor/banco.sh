# Comandos do banco usados pela cópia e pela restauração. Só definições: infra/testes/copia.sh também carrega.
# shellcheck shell=bash

# "tabela|linhas" de cada tabela: só números, nenhum dado.
CONTAGEM="select table_name, (xpath('/row/n/text()', query_to_xml(
    format('select count(*) as n from %I.%I', table_schema, table_name), false, true, '')))[1]::text
  from information_schema.tables
  where table_schema = 'public' and table_type = 'BASE TABLE'
  order by table_name;"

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
