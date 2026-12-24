#!/usr/bin/env bash
# Publica uma versão: cópia do banco, imagens, subida e conferência. Chamado pelo documento de publicação.
# Uso: publicar.sh <sha> <resumo da api> <resumo do site>
# "guardado" no lugar dos dois resumos volta a uma versão que já esteve neste servidor.
# Se a versão nova não responder e não tiver trazido migração, volta sozinho à anterior.
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

NOVA="${1:-}"
RESUMO_DA_API="${2:-}"
RESUMO_DO_SITE="${3:-}"
conferir_sha "$NOVA"
travar
if [ "$RESUMO_DA_API" = guardado ] && [ "$RESUMO_DO_SITE" = guardado ]; then
  RESUMO_DA_API="$(resumo_guardado RESUMO_DA_API "$RAIZ/versoes/$NOVA/versao.env")"
  RESUMO_DO_SITE="$(resumo_guardado RESUMO_DO_SITE "$RAIZ/versoes/$NOVA/versao.env")"
  [ -n "$RESUMO_DA_API" ] || falhar "Esta versão nunca foi publicada neste servidor."
fi
carregar_parametros
gravar_env
preparar_versao "$NOVA" "$RESUMO_DA_API" "$RESUMO_DO_SITE"
ANTERIOR="$(versao_atual)"

echo "Baixando as imagens"
composicao "$NOVA" pull --quiet

# Uso: na_imagem_nova <argumentos do manage.py>, contra o banco em uso.
na_imagem_nova() {
  composicao "$NOVA" run --rm --no-deps -T api python manage.py "$@" </dev/null
}

TEM_MIGRACAO=sim
COPIA_PARADA=nao
if [ -z "$ANTERIOR" ]; then
  # A idade da última cópia conta a partir da primeira publicação.
  touch "$RAIZ/ultima-copia"
else
  composicao "$ANTERIOR" up -d --wait db

  # Migração que o banco já tem e esta versão não conhece: é uma versão antiga demais para estes dados.
  desconhecidas="$(na_imagem_nova shell -v 0 -c "
from django.db import connection
from django.db.migrations.loader import MigrationLoader
carregador = MigrationLoader(connection)
print(len(set(carregador.applied_migrations) - set(carregador.disk_migrations)))" 2>/dev/null | tail -n 1)" ||
    desconhecidas=erro
  [ "$desconhecidas" = 0 ] ||
    falhar "Esta versão não serve para o banco atual. Restaure a cópia feita antes da migração (infra/README.md)."

  # A cópia é diária: mais de 48 horas sem nenhuma quer dizer que a rotina parou.
  if [ -z "$(find "$RAIZ/ultima-copia" -mmin -2880 2>/dev/null)" ]; then COPIA_PARADA=sim; fi
  echo "Copiando o banco e os anexos"
  fazer_copia "$ANTERIOR"

  # Na dúvida (qualquer erro), conta como se houvesse migração, e não há volta automática.
  if na_imagem_nova migrate --check >/dev/null 2>&1; then TEM_MIGRACAO=nao; fi
fi

echo "Subindo a versão $NOVA"
if subir_versao "$NOVA"; then
  marcar_atual "$NOVA"
  # As imagens antigas podem ser baixadas de novo; aqui só ocupam disco.
  docker image prune --all --force --filter until=168h >/dev/null
  echo "Publicada: $NOVA"
  # Falha de propósito, depois de publicar: é o aviso de que a rotina parou.
  [ "$COPIA_PARADA" = nao ] ||
    falhar "A versão subiu, mas a cópia diária estava parada havia mais de 48 horas. Veja infra/README.md."
  exit 0
fi

if [ -z "$ANTERIOR" ]; then
  # Fica marcada para a próxima tentativa ter de onde partir.
  marcar_atual "$NOVA"
  falhar "A primeira publicação não ficou saudável. Corrija e publique de novo."
fi
if [ "$TEM_MIGRACAO" = sim ]; then
  falhar "A versão nova falhou e trouxe migração. Nada volta sozinho: veja 'Voltar atrás' em infra/README.md."
fi
echo "A versão nova falhou. Voltando para $ANTERIOR" >&2
subir_versao "$ANTERIOR" || falhar "A volta para $ANTERIOR também falhou."
falhar "A versão $NOVA não foi publicada. O site segue em $ANTERIOR."
