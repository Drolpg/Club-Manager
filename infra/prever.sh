#!/usr/bin/env bash
# Mostra o que `subir.sh` mudaria, sem aplicar.
# Uso: bash infra/prever.sh alertas|servidor --perfil <nome>
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

iniciar "$@"
preparar_pilha "${ARGUMENTOS[0]:-}"
confirmar "Vou pedir à AWS uma prévia da pilha $PILHA. Nenhum recurso é criado, e a prévia é apagada no fim." sim
criar_previa
if [ "$HA_MUDANCAS" = sim ]; then
  descartar_previa
  printf '\nIsto foi só a prévia. Nada mudou.\n'
else
  printf '\nNada a mudar na pilha %s.\n' "$PILHA"
fi
