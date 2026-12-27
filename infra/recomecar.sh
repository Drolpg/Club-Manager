#!/usr/bin/env bash
# Tira do sistema tudo o que foi lançado no teste. Ficam os usuários, as configurações e os documentos ditos.
# Sem --valer é um ensaio: monta o banco novo ao lado, mostra a contagem e apaga. Nada do sistema muda.
# Uso: bash infra/recomecar.sh --perfil <nome>                                   ensaia e lista os documentos
#      bash infra/recomecar.sh --perfil <nome> --documento <código>              ensaia, com o documento
#      bash infra/recomecar.sh --perfil <nome> --documento <código> --valer      troca os bancos
#      bash infra/recomecar.sh --perfil <nome> --nenhum-documento --valer        idem, sem ficar documento
#      bash infra/recomecar.sh --perfil <nome> --apagar <banco guardado>         dias depois, apaga o do teste
# --documento pode se repetir. O código é o fim do endereço da página do documento.
source "$(dirname "${BASH_SOURCE[0]}")/comum.sh"

iniciar "$@"
MODO=ensaio GUARDADO="" NENHUM=nao DOCUMENTOS=()
set -- "${ARGUMENTOS[@]}"
while [ $# -gt 0 ]; do
  case "$1" in
    --documento)
      [[ "${2:-}" =~ ^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$ ]] ||
        falhar "Diga o código do documento, que é o fim do endereço da página dele."
      DOCUMENTOS+=("$2")
      shift 2
      ;;
    --nenhum-documento)
      NENHUM=sim
      shift
      ;;
    --valer)
      MODO=valer
      shift
      ;;
    --apagar)
      [[ "${2:-}" =~ ^antes_do_recomeco_[0-9]{14}$ ]] ||
        falhar "Diga o banco guardado, com o nome mostrado no fim do recomeço: antes_do_recomeco_…"
      MODO=apagar GUARDADO="$2"
      [ $# -eq 2 ] && [ ${#DOCUMENTOS[@]} -eq 0 ] && [ "$NENHUM" = nao ] ||
        falhar "--apagar não aceita outras opções."
      shift 2
      ;;
    *) falhar "Não conheço a opção $1." ;;
  esac
done
if [ "$NENHUM" = sim ]; then
  [ ${#DOCUMENTOS[@]} -eq 0 ] || falhar "Use --documento ou --nenhum-documento, não os dois."
  DOCUMENTOS=(nenhum)
fi

ROTEIRO=/opt/club-manager/atual/infra/servidor/recomecar.sh
case "$MODO" in
  ensaio)
    confirmar "Ensaio: vou montar o banco novo ao lado, conferir e apagar. O site continua no ar." sim
    no_servidor "bash $ROTEIRO ensaio ${DOCUMENTOS[*]}"
    ;;
  valer)
    exigir_valor ENDERECO
    [ ${#DOCUMENTOS[@]} -gt 0 ] || falhar "Diga --documento <código> do que fica, ou --nenhum-documento."
    confirmar "O site vai parar por alguns minutos. TUDO o que foi lançado sai do sistema: cobranças,
pagamentos, saídas, eventos, comunicados, avisos e relatórios. Ficam os usuários, as configurações e só os
documentos ditos.
Antes, é feita uma cópia de segurança, e o banco de agora fica guardado com outro nome." "$ENDERECO"
    no_servidor "bash $ROTEIRO valer ${DOCUMENTOS[*]}"
    ;;
  apagar)
    confirmar "Vou apagar o banco guardado do teste e os arquivos que só ele cita. Depois disto, a
volta é só pela cópia de segurança, que vence em 14 dias se você não a baixou." "$GUARDADO"
    no_servidor "bash $ROTEIRO apagar $GUARDADO"
    ;;
esac
