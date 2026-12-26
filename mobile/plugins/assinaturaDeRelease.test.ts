import { comAssinaturaDeRelease } from './app-build-gradle'

// O trecho do app/build.gradle que o Expo gera hoje.
const GERADO = `android {
    namespace 'app.clubmanager'
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
}
`

const blocoDe = (tipo: 'debug' | 'release', texto: string) =>
  new RegExp(`buildTypes \\{[^]*?\\n {8}${tipo} \\{\\n([^]*?)\\n {8}\\}`).exec(texto)![1]!

describe('assinatura da release', () => {
  const pronto = comAssinaturaDeRelease(GERADO)

  it('tira a chave de depuração da release e mantém a do build de depuração', () => {
    expect(blocoDe('release', pronto)).not.toContain('signingConfigs.debug')
    expect(blocoDe('release', pronto)).toContain(
      'signingConfig temAssinaturaDeRelease ? signingConfigs.release : null',
    )
    expect(blocoDe('debug', pronto)).toContain('signingConfig signingConfigs.debug')
  })

  it('só assina com as três variáveis preenchidas, lidas na hora de compilar', () => {
    expect(pronto).toContain("['ARQUIVO', 'ALIAS', 'SENHA'].collect { System.getenv('CM_ASSINATURA_' + it) }")
    // No Groovy, nulo e texto vazio contam como falso.
    expect(pronto).toContain('def temAssinaturaDeRelease = assinaturaDeRelease.every()')
    expect(pronto).toContain('if (temAssinaturaDeRelease) {')
  })

  it('não muda mais nada no arquivo', () => {
    const semOTrecho = pronto
      .replace(/^[ \t]*\/\/ @assinatura-de-release inicio[^]*?\/\/ @assinatura-de-release fim\n/gm, '')
      .replace('temAssinaturaDeRelease ? signingConfigs.release : null', 'signingConfigs.debug')
    expect(semOTrecho).toBe(GERADO)
  })

  it('aplicada duas vezes, não duplica nada', () => {
    expect(comAssinaturaDeRelease(pronto)).toBe(pronto)
  })

  it('aceita as quebras de linha do Windows', () => {
    const doWindows = comAssinaturaDeRelease(GERADO.replace(/\n/g, '\r\n'))
    expect(doWindows).toContain('signingConfig temAssinaturaDeRelease')
  })

  it.each([
    ['sem o bloco de assinaturas', GERADO.replace('    signingConfigs {', '    outraCoisa {')],
    ['com dois blocos de assinaturas', GERADO.replace('    buildTypes {', '    signingConfigs {\n    }\n$&')],
    ['sem a chave de depuração na release', GERADO.replace(/(apk-android\.\n) +signingConfig .*\n/, '$1')],
  ])('para com uma mensagem clara %s', (_caso, texto) => {
    expect(() => comAssinaturaDeRelease(texto)).toThrow(/build\.gradle.*plugins\/app-build-gradle\.js/s)
  })
})
