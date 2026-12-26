#!/usr/bin/env bash
# Instala o APK de desenvolvimento no aparelho ligado e roda os fluxos do ponta a ponta (RNF-19, ADR-028).
#
# O aparelho precisa estar sem bloqueio de tela: o F4 começa sem, põe o PIN e tira no fim.
#
# Antes de chamar: a API no ar com a semente aplicada (backend/scripts/semente_e2e.py) e o Metro na porta
# 8081 (`npx expo start --dev-client`, em mobile/).
#
# Variáveis:
#   APK                  caminho do APK de desenvolvimento
#   E2E_SENHA_DIRETOR    as mesmas senhas sorteadas que foram entregues à semente, das contas que os
#   E2E_SENHA_APROVADOR  fluxos usam
#   E2E_SENHA_ADMIN
#   E2E_PIN              PIN sorteado, de 6 dígitos, posto no aparelho só durante a parte do F4
#   E2E_PORTA_DA_API     porta da API nesta máquina (padrão 8000); no aparelho o app usa sempre a 8000
#   E2E_SAIDA            pasta dos relatórios JUnit (padrão: uma pasta temporária nova)
#   MAESTRO              executável do Maestro (padrão: maestro)
set -euo pipefail

pasta="$(cd "$(dirname "$0")" && pwd)"

: "${APK:?informe o caminho do APK de desenvolvimento}"
: "${E2E_SENHA_DIRETOR:?informe a senha do diretor de teste}"
: "${E2E_SENHA_APROVADOR:?informe a senha do aprovador de teste}"
: "${E2E_SENHA_ADMIN:?informe a senha do admin de teste}"
: "${E2E_PIN:?informe o PIN do F4}"
porta_da_api="${E2E_PORTA_DA_API:-8000}"
saida="${E2E_SAIDA:-$(mktemp -d)}"
maestro="${MAESTRO:-maestro}"
export MAESTRO_CLI_NO_ANALYTICS=true

parar() {
  echo "$1" >&2
  exit 1
}

[[ $E2E_PIN =~ ^[0-9]{6}$ ]] || parar "E2E_PIN precisa ter 6 dígitos."

# Confere o que o app vai procurar antes de mexer no aparelho: a falha sai clara, e não como espera
# estourada.
curl -fsS "http://127.0.0.1:8081/status" 2>/dev/null | grep -q "packager-status:running" ||
  parar "O Metro não respondeu na porta 8081."
curl -fsS "http://127.0.0.1:$porta_da_api/api/v1/health/" >/dev/null 2>&1 ||
  parar "A API não respondeu na porta $porta_da_api."

# Um bloqueio que já exista não é mexido: o F4 não teria como começar sem ele, nem como devolvê-lo.
adb shell locksettings verify | grep -q "verified successfully" ||
  parar "O aparelho já tem bloqueio de tela."
bloqueio_desativado=$(adb shell locksettings get-disabled | tr -d '\r')
pin_posto=0

# Só o que este roteiro mudou é desfeito: o aparelho pode ser compartilhado.
limpar() {
  if [ "$pin_posto" = 1 ]; then
    adb shell locksettings clear --old "$E2E_PIN" >/dev/null || echo "Não consegui tirar o PIN." >&2
    adb shell locksettings set-disabled "$bloqueio_desativado" >/dev/null || true
  fi
  adb reverse --remove tcp:8081 || true
  adb reverse --remove tcp:8000 || true
}
trap limpar EXIT

adb reverse tcp:8081 tcp:8081
adb reverse tcp:8000 "tcp:$porta_da_api"
adb install -r "$APK"

mkdir -p "$saida"

rodar_fluxo() {
  "$maestro" test -e "E2E_SENHA_DIRETOR=$E2E_SENHA_DIRETOR" \
    -e "E2E_SENHA_APROVADOR=$E2E_SENHA_APROVADOR" \
    -e "E2E_SENHA_ADMIN=$E2E_SENHA_ADMIN" -e "E2E_PIN=$E2E_PIN" \
    --format junit --output "$saida/$2.xml" "$1"
}

falhas=()
executar() {
  local nome
  nome="$(basename "$1" .yaml)"
  if ! rodar_fluxo "$1" "$nome"; then
    echo "$nome falhou; repetindo uma única vez."
    rodar_fluxo "$1" "$nome-repeticao" || falhas+=("$nome")
  fi
}

# O F4 roda por último, porque mexe no bloqueio de tela do aparelho.
for fluxo in "$pasta"/fluxos/f[!4]*.yaml; do
  executar "$fluxo"
done
executar "$pasta/fluxos/f4a-admin-sem-bloqueio.yaml"
# A saída do set-pin repete o PIN: não vai para o registro.
pin_posto=1
adb shell locksettings set-pin "$E2E_PIN" >/dev/null
executar "$pasta/fluxos/f4b-admin-com-pin.yaml"

echo "Relatórios em $saida"
[ ${#falhas[@]} -eq 0 ] || parar "Fluxos com falha: ${falhas[*]}"
