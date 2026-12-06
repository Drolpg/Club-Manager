// Aponta o build nativo para o CMake indicado na variável de ambiente ANDROID_CMAKE_DIR da máquina, gravando
// o cmake.dir no android/local.properties a cada prebuild. O ninja do CMake 3.22.1 (o padrão do Android)
// recusa caminhos acima de 260 caracteres no Windows; o de um CMake mais novo respeita os caminhos longos.
// Sem a variável (por exemplo, no CI), nada muda. Nenhum caminho de máquina fica no repositório.
const fs = require('node:fs')
const path = require('node:path')
const { withDangerousMod } = require('expo/config-plugins')

const { comCmakeDir } = require('./local-properties')

function comCmakeDoSdk(config) {
  return withDangerousMod(config, [
    'android',
    (configuracao) => {
      const arquivo = path.join(configuracao.modRequest.platformProjectRoot, 'local.properties')
      const atual = fs.existsSync(arquivo) ? fs.readFileSync(arquivo, 'utf8') : ''
      const novo = comCmakeDir(atual, process.env.ANDROID_CMAKE_DIR)
      if (novo !== atual) fs.writeFileSync(arquivo, novo)
      return configuracao
    },
  ])
}

module.exports = comCmakeDoSdk
