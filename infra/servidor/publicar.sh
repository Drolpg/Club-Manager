#!/usr/bin/env bash
# Publica uma versão: cópia do banco, imagens, subida e conferência. Chamado pelo documento de publicação.
# Se a versão nova não responder e não tiver trazido migração, volta sozinho à anterior.
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

NOVA="${1:-}"
conferir_sha "$NOVA"
travar
carregar_parametros
gravar_env
preparar_versao "$NOVA"
ANTERIOR="$(versao_atual)"

echo "Baixando as imagens"
composicao "$NOVA" pull --quiet

# Uso: na_imagem_nova <argumentos do manage.py>, contra o banco em uso.
na_imagem_nova() {
  composicao "$NOVA" run --rm --no-deps -T api python manage.py "$@" </dev/null
}

TEM_MIGRACAO=sim
if [ -n "$ANTERIOR" ]; then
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
