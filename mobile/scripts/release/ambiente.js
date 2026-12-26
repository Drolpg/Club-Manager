// O ambiente de cada processo da release. A senha da chave vai só a quem compila e assina; a leitura dos
// arquivos .env fica desligada, para nada do desenvolvimento entrar no app distribuído (ADR-029).

// No Windows o nome da variável não diferencia maiúsculas.
const DA_CHAVE = /^CM_ASSINATURA_/i
const DO_BUILD = /^(EXPO_PUBLIC_.*|EXPO_NO_DOTENV|GOOGLE_SERVICES_JSON|CM_RELEASE|ANDROID_(HOME|CMAKE_DIR))$/i

function sem(ambiente, ...padroes) {
  return Object.fromEntries(Object.entries(ambiente).filter(([nome]) => !padroes.some((p) => p.test(nome))))
}

function ambientesDaRelease(sessao, valores, senha, { sdk, cmake }) {
  const conferencia = sem(sessao, DA_CHAVE)
  const geracao = {
    ...sem(conferencia, DO_BUILD),
    ANDROID_HOME: sdk,
    ...(cmake ? { ANDROID_CMAKE_DIR: cmake } : {}),
    EXPO_PUBLIC_API_URL: valores.EXPO_PUBLIC_API_URL,
    ...(valores.GOOGLE_SERVICES_JSON ? { GOOGLE_SERVICES_JSON: valores.GOOGLE_SERVICES_JSON } : {}),
    EXPO_NO_DOTENV: '1',
    CM_RELEASE: '1',
  }
  const compilacao = {
    ...geracao,
    CM_ASSINATURA_ARQUIVO: valores.CM_ASSINATURA_ARQUIVO,
    CM_ASSINATURA_ALIAS: valores.CM_ASSINATURA_ALIAS,
    CM_ASSINATURA_SENHA: senha,
  }
  return { geracao, compilacao, conferencia }
}

module.exports = { ambientesDaRelease }
