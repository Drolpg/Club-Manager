// Mudar o tamanho da letra do sistema com o app aberto recria a tela, e o que a pessoa digitou se perde. Com
// `fontScale` declarado, o Android avisa o React Native, que redesenha com a letra nova sem recriar nada.
const { withAndroidManifest, withMainActivity } = require('expo/config-plugins')

const { comLetraAvisada } = require('./main-activity')

function comFonteSemRecriar(manifesto) {
  const telas = (manifesto.manifest.application ?? []).flatMap(({ activity }) => activity ?? [])
  const principal = telas.find(({ $ }) => $['android:name'] === '.MainActivity')
  const atuais = principal?.$['android:configChanges']
  if (!atuais) {
    throw new Error(
      'AndroidManifest.xml: não achei a MainActivity com android:configChanges. O manifesto gerado pelo Expo ' +
        'mudou: ajuste mobile/plugins/fonte-sem-recriar.js. Sem isso, mudar o tamanho da letra apaga o que ' +
        'foi digitado.',
    )
  }
  if (!atuais.split('|').includes('fontScale')) {
    principal.$['android:configChanges'] = `${atuais}|fontScale`
  }
  return manifesto
}

module.exports = (config) =>
  withMainActivity(
    withAndroidManifest(config, (configuracao) => {
      configuracao.modResults = comFonteSemRecriar(configuracao.modResults)
      return configuracao
    }),
    (configuracao) => {
      configuracao.modResults.contents = comLetraAvisada(configuracao.modResults.contents)
      return configuracao
    },
  )
module.exports.comFonteSemRecriar = comFonteSemRecriar
