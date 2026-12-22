#!/usr/bin/env bash
# Instala o APK de desenvolvimento no aparelho ligado e roda os fluxos do ponta a ponta (RNF-19, ADR-028).
#
# Antes de chamar: a API no ar com a semente aplicada (backend/scripts/semente_e2e.py) e o Metro na porta
# 8081 (`npx expo start --dev-client`, em mobile/).
#
# Variáveis:
#   APK                  caminho do APK de desenvolvimento
#   E2E_SENHA_DIRETOR    a mesma senha sorteada que foi entregue à semente
#   E2E_PORTA_DA_API     porta da API nesta máquina (padrão 8000); no aparelho o app usa sempre a 8000
#   E2E_SAIDA            pasta dos relatórios JUnit (padrão: uma pasta temporária nova)
#   MAESTRO              executável do Maestro (padrão: maestro)
set -euo pipefail

pasta="$(cd "$(dirname "$0")" && pwd)"

: "${APK:?informe o caminho do APK de desenvolvimento}"
: "${E2E_SENHA_DIRETOR:?informe a senha do diretor de teste}"
porta_da_api="${E2E_PORTA_DA_API:-8000}"
saida="${E2E_SAIDA:-$(mktemp -d)}"
maestro="${MAESTRO:-maestro}"
export MAESTRO_CLI_NO_ANALYTICS=true

parar() {
  echo "$1" >&2
  exit 1
}

# Confere o que o app vai procurar antes de mexer no aparelho: a falha sai clara, e não como espera
# estourada.
curl -fsS "http://127.0.0.1:8081/status" 2>/dev/null | grep -q "packager-status:running" ||
  parar "O Metro não respondeu na porta 8081."
curl -fsS "http://127.0.0.1:$porta_da_api/api/v1/health/" >/dev/null 2>&1 ||
  parar "A API não respondeu na porta $porta_da_api."

# Só os encaminhamentos deste roteiro são removidos: o aparelho pode ser compartilhado.
limpar() {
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
    --format junit --output "$saida/$2.xml" "$1"
}

falhas=()
for fluxo in "$pasta"/fluxos/*.yaml; do
  nome="$(basename "$fluxo" .yaml)"
  if ! rodar_fluxo "$fluxo" "$nome"; then
    echo "$nome falhou; repetindo uma única vez."
    rodar_fluxo "$fluxo" "$nome-repeticao" || falhas+=("$nome")
  fi
done

echo "Relatórios em $saida"
[ ${#falhas[@]} -eq 0 ] || parar "Fluxos com falha: ${falhas[*]}"
