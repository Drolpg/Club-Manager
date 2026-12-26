// Voltar ao app pelos recentes não abre de novo o aviso ou o link que a pessoa já tinha tocado.
const { withMainActivity } = require('expo/config-plugins')

const { comAvisoAbertoUmaVez } = require('./main-activity')

module.exports = (config) =>
  withMainActivity(config, (configuracao) => {
    configuracao.modResults.contents = comAvisoAbertoUmaVez(configuracao.modResults.contents)
    return configuracao
  })
