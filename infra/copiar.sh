#!/usr/bin/env bash
# Cópias de segurança do banco e dos anexos.
# Uso: bash infra/copiar.sh --perfil <nome>                  lista as que existem e faz uma agora
#      bash infra/copiar.sh --perfil <nome> --baixar <cópia>  traz para infra/local/copias/
#      bash infra/copiar.sh --perfil <nome> --enviar <cópia>  leva de infra/local/copias/ para esta conta
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

iniciar "$@"
ACAO="${ARGUMENTOS[0]:-}"
COPIA="${ARGUMENTOS[1]:-}"
BUCKET="$(bucket_das_copias)"
[ -n "$BUCKET" ] || falhar "Não achei o bucket das cópias nesta conta."
PASTA="$LOCAL/copias/$COPIA"

case "$ACAO" in
  "")
    # Antes de fazer a nova, que esconderia uma rotina diária parada.
    mostrar_copias "$BUCKET"
    confirmar "Vou copiar o banco e os anexos do servidor para o S3. O site continua no ar." sim
    no_servidor "bash /opt/club-manager/atual/infra/servidor/copiar.sh"
    ;;
  --baixar)
    conferir_id_da_copia "$COPIA"
    confirmar "Vou baixar a cópia para $PASTA. Ela tem todos os dados do sistema: guarde em lugar seguro." sim
    mkdir -p "$PASTA"
    nuvem s3 cp --recursive --only-show-errors "s3://$BUCKET/backups/$COPIA/" "$(caminho_nativo "$PASTA")"
    conferir_copia_local "$COPIA"
    printf 'Cópia conferida em %s\n' "$PASTA"
    ;;
  --enviar)
    conferir_id_da_copia "$COPIA"
    conferir_copia_local "$COPIA"
    confirmar "Vou enviar a cópia $COPIA para o bucket desta conta." sim
    nuvem s3 cp --recursive --only-show-errors "$(caminho_nativo "$PASTA")" "s3://$BUCKET/backups/$COPIA/"
    printf 'Cópia enviada.\n'
    ;;
  *) falhar "Não conheço a opção $ACAO. Use --baixar ou --enviar." ;;
esac
