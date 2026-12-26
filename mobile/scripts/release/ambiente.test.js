const { ambientesDaRelease } = require('./ambiente')

const SESSAO = {
  Path: 'C:/bin',
  cm_assinatura_senha: 'senha-marcada',
  CM_ASSINATURA_ARQUIVO: 'da-sessao',
  GOOGLE_SERVICES_JSON: 'do-desenvolvimento',
  EXPO_PUBLIC_API_URL: 'http://do-desenvolvimento',
  EXPO_PUBLIC_OUTRA: 'do-desenvolvimento',
}
const VALORES = {
  EXPO_PUBLIC_API_URL: 'https://clube.exemplo.org',
  GOOGLE_SERVICES_JSON: 'C:/cofre/g.json',
  CM_ASSINATURA_ARQUIVO: 'C:/cofre/chave.p12',
  CM_ASSINATURA_ALIAS: 'clubmanager',
  CM_ASSINATURA_SHA256: 'AB',
}
const FERRAMENTAS = { sdk: 'C:/Sdk', cmake: 'C:/Sdk/cmake/4.1.2' }

describe('ambiente dos processos da release', () => {
  const ambientes = ambientesDaRelease(SESSAO, VALORES, 'senha-marcada', FERRAMENTAS)

  it('entrega a senha só ao passo que compila e assina', () => {
    expect(ambientes.compilacao).toMatchObject({
      CM_ASSINATURA_ARQUIVO: 'C:/cofre/chave.p12',
      CM_ASSINATURA_ALIAS: 'clubmanager',
      CM_ASSINATURA_SENHA: 'senha-marcada',
    })
    for (const outro of [ambientes.geracao, ambientes.conferencia]) {
      expect(JSON.stringify(outro)).not.toMatch(/ASSINATURA|marcada/i)
    }
  })

  it('usa o arquivo de configuração, e nunca o que é do desenvolvimento', () => {
    for (const passo of [ambientes.geracao, ambientes.compilacao]) {
      expect(passo).toMatchObject({
        Path: 'C:/bin',
        EXPO_PUBLIC_API_URL: 'https://clube.exemplo.org',
        GOOGLE_SERVICES_JSON: 'C:/cofre/g.json',
        EXPO_NO_DOTENV: '1',
        CM_RELEASE: '1',
        ANDROID_HOME: 'C:/Sdk',
        ANDROID_CMAKE_DIR: 'C:/Sdk/cmake/4.1.2',
      })
      expect(JSON.stringify(passo)).not.toContain('do-desenvolvimento')
    }
  })

  it('sem o arquivo do Firebase, não aproveita o da sessão', () => {
    const semFirebase = { ...VALORES, GOOGLE_SERVICES_JSON: undefined }
    const { geracao } = ambientesDaRelease(SESSAO, semFirebase, 's', FERRAMENTAS)
    expect(geracao).not.toHaveProperty('GOOGLE_SERVICES_JSON')
  })
})
