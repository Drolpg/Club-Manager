// Impede que o cliente HTTP do Android reenvie sozinho uma escrita quando a conexão cai antes da resposta: a
// API já pode ter gravado, e cada reenvio gravaria de novo. Vale em todo build, porque entra no prebuild.
const { withMainApplication } = require('expo/config-plugins')

const { comEscritaSemRepeticao } = require('./main-application')

function comEscritaSemRepeticaoNoAndroid(config) {
  return withMainApplication(config, (configuracao) => {
    configuracao.modResults.contents = comEscritaSemRepeticao(configuracao.modResults.contents)
    return configuracao
  })
}

module.exports = comEscritaSemRepeticaoNoAndroid
