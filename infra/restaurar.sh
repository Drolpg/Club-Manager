#!/usr/bin/env bash
# Restaura uma cópia. Sem --valer é um ensaio: usa um banco temporário e não toca nos dados do sistema.
# Uso: bash infra/restaurar.sh --perfil <nome>                    lista as cópias
#      bash infra/restaurar.sh --perfil <nome> <cópia>            ensaia
#      bash infra/restaurar.sh --perfil <nome> <cópia> --valer    troca os dados do sistema pelos da cópia
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

iniciar "$@"
COPIA="${ARGUMENTOS[0]:-}"
MODO="${ARGUMENTOS[1]:-}"
if [ -z "$COPIA" ]; then
  BUCKET="$(bucket_das_copias)"
  [ -n "$BUCKET" ] || falhar "Não achei o bucket das cópias nesta conta."
  mostrar_copias "$BUCKET"
  exit 0
fi
conferir_id_da_copia "$COPIA"

case "$MODO" in
  "")
    confirmar "Ensaio: vou restaurar $COPIA num banco temporário, comparar e apagar. O site continua no ar." sim
    no_servidor "bash /opt/club-manager/atual/infra/servidor/restaurar.sh $COPIA ensaio"
    ;;
  --valer)
    confirmar "O site vai parar por alguns minutos. TUDO o que foi registrado depois de $COPIA sai do sistema,
e o sistema volta à versão que estava no ar naquela hora. Se há contas anonimizadas, elas são anonimizadas de
novo, e fica a versão de agora." "$COPIA"
    no_servidor "bash /opt/club-manager/atual/infra/servidor/restaurar.sh $COPIA valer"
    ;;
  *) falhar "Não conheço a opção $MODO." ;;
esac
