const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

const { acharJava, acharSdk } = require('./ferramentas')

describe('ferramentas da release', () => {
  let pasta

  beforeEach(() => {
    pasta = mkdtempSync(join(tmpdir(), 'ferramentas-'))
  })

  afterEach(() => rmSync(pasta, { recursive: true, force: true }))

  const criar = (...partes) => mkdirSync(join(pasta, ...partes), { recursive: true })

  it('acha o SDK na pasta padrão do Android Studio e usa as versões mais novas', () => {
    for (const versao of ['36.0.0', '37.0.0', '9.0.0']) criar('Android', 'Sdk', 'build-tools', versao)
    for (const versao of ['3.22.1', '3.31.6', '4.1.2']) criar('Android', 'Sdk', 'cmake', versao)
    const { sdk, cmake, apksigner } = acharSdk({ LOCALAPPDATA: pasta })
    expect(sdk).toBe(join(pasta, 'Android', 'Sdk'))
    expect(cmake).toBe(join(sdk, 'cmake', '4.1.2'))
    expect(apksigner).toBe(join(sdk, 'build-tools', '37.0.0', 'lib', 'apksigner.jar'))
  })

  it('as variáveis da máquina valem mais que o padrão', () => {
    criar('sdk', 'build-tools', '37.0.0')
    const daMaquina = { ANDROID_HOME: join(pasta, 'sdk'), ANDROID_CMAKE_DIR: 'C:/cmake', LOCALAPPDATA: 'x' }
    const achado = acharSdk(daMaquina)
    expect(achado).toMatchObject({ sdk: join(pasta, 'sdk'), cmake: 'C:/cmake' })
  })

  it('diz o que falta na máquina', () => {
    expect(() => acharSdk({ LOCALAPPDATA: pasta })).toThrow(/ANDROID_HOME/)
    expect(() => acharJava({})).toThrow(/JAVA_HOME/)
    expect(() => acharJava({ JAVA_HOME: pasta })).toThrow(/JAVA_HOME/)
  })

  it('acha os programas do JDK', () => {
    criar('bin')
    const nome = process.platform === 'win32' ? 'keytool.exe' : 'keytool'
    writeFileSync(join(pasta, 'bin', nome), '')
    expect(acharJava({ JAVA_HOME: pasta }).keytool).toBe(join(pasta, 'bin', nome))
  })
})
