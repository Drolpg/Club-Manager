// As ferramentas já instaladas na máquina: o JDK e o SDK do Android. Nada é baixado por aqui.
const { existsSync, readdirSync } = require('node:fs')
const { join } = require('node:path')

const doWindows = process.platform === 'win32'

const emOrdem = (a, b) => a.localeCompare(b, 'en', { numeric: true })

/** A pasta de versão mais nova que atende à condição, ou nulo. */
function maisNova(pasta, serve) {
  if (!existsSync(pasta)) return null
  const versoes = readdirSync(pasta).filter((nome) => /^\d+(\.\d+)+$/.test(nome) && serve(nome))
  const ultima = versoes.sort(emOrdem).at(-1)
  return ultima ? join(pasta, ultima) : null
}

function acharJava(ambiente) {
  const pasta = ambiente.JAVA_HOME && join(ambiente.JAVA_HOME, 'bin')
  const programa = (nome) => join(pasta, doWindows ? `${nome}.exe` : nome)
  if (!pasta || !existsSync(programa('keytool'))) {
    throw new Error('Defina JAVA_HOME com a pasta de um JDK 17 (o do Android Studio serve: é a pasta jbr).')
  }
  return {
    java: programa('java'),
    keytool: programa('keytool'),
    jarsigner: programa('jarsigner'),
    jar: programa('jar'),
  }
}

function acharSdk(ambiente) {
  const padrao = ambiente.LOCALAPPDATA && join(ambiente.LOCALAPPDATA, 'Android', 'Sdk')
  const sdk = ambiente.ANDROID_HOME || padrao
  const daVersao = sdk && maisNova(join(sdk, 'build-tools'), () => true)
  if (!daVersao) throw new Error('Não achei o SDK do Android com Build-Tools: defina ANDROID_HOME.')
  // O ninja do CMake padrão do Android recusa caminhos acima de 260 caracteres no Windows (README).
  const cmake =
    ambiente.ANDROID_CMAKE_DIR || maisNova(join(sdk, 'cmake'), (versao) => emOrdem(versao, '3.31') >= 0)
  if (doWindows && !cmake) throw new Error('Instale um CMake 3.31 ou mais novo pelo SDK Manager do Android.')
  return {
    sdk,
    cmake,
    aapt2: join(daVersao, doWindows ? 'aapt2.exe' : 'aapt2'),
    apksigner: join(daVersao, 'lib', 'apksigner.jar'),
  }
}

module.exports = { acharJava, acharSdk }
