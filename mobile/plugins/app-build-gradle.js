// Troca, no app/build.gradle gerado, a assinatura da release: o Expo usa nela a chave pública de depuração.
// A chave da release vem de três variáveis de ambiente, lidas só na hora de compilar. Sem as três, a
// release sai sem assinatura, e o Android não a instala (ADR-029).
const INICIO = '// @assinatura-de-release inicio'
const FIM = '// @assinatura-de-release fim'

const ASSINATURAS = /^ {4}signingConfigs \{[ \t\r]*$/gm
// A primeira assinatura dentro do bloco `release` dos tipos de build, sem passar do fim dele.
const DA_RELEASE =
  /(^ {8}release \{[ \t\r]*\n(?:(?! {8}\})[^\n]*\n)*? {12}signingConfig )signingConfigs\.debug(?=[ \t\r]*$)/gm

const LEITURA = `    ${INICIO}
    def assinaturaDeRelease = ['ARQUIVO', 'ALIAS', 'SENHA'].collect { System.getenv('CM_ASSINATURA_' + it) }
    def temAssinaturaDeRelease = assinaturaDeRelease.every()
    ${FIM}
`

const CHAVE = `
        ${INICIO}
        release {
            if (temAssinaturaDeRelease) {
                storeType 'PKCS12'
                storeFile file(assinaturaDeRelease[0])
                storePassword assinaturaDeRelease[2]
                keyAlias assinaturaDeRelease[1]
                keyPassword assinaturaDeRelease[2]
            }
        }
        ${FIM}`

function comAssinaturaDeRelease(conteudo) {
  if (conteudo.includes(INICIO)) return conteudo
  const blocos = conteudo.match(ASSINATURAS)?.length ?? 0
  const assinadas = conteudo.match(DA_RELEASE)?.length ?? 0
  if (blocos !== 1 || assinadas !== 1) {
    throw new Error(
      `app/build.gradle: esperava um bloco signingConfigs e uma release com a chave de depuração, e achei ` +
        `${blocos} e ${assinadas}. O arquivo gerado pelo Expo mudou: ajuste ` +
        'mobile/plugins/app-build-gradle.js. Sem isso, a release sai assinada com uma chave pública.',
    )
  }
  return conteudo
    .replace(DA_RELEASE, (_tudo, antes) => `${antes}temAssinaturaDeRelease ? signingConfigs.release : null`)
    .replace(ASSINATURAS, (linha) => LEITURA + linha + CHAVE)
}

module.exports = { comAssinaturaDeRelease }
