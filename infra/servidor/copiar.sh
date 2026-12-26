#!/usr/bin/env bash
# Copia o banco e os anexos para o S3. Roda todo dia pelo agendador do servidor e quando o dono pede.
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

travar 1800
VERSAO="$(versao_atual)"
[ -n "$VERSAO" ] || falhar "Ainda não há nenhuma versão publicada."
carregar_parametros
fazer_copia "$VERSAO"
