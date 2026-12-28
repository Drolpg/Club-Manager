// O segundo aviso tocado enquanto o app abre vale mais que o primeiro.
const { withMainActivity } = require('expo/config-plugins')

const { comUltimoAvisoTocado } = require('./main-activity')

module.exports = (config) =>
  withMainActivity(config, (configuracao) => {
    configuracao.modResults.contents = comUltimoAvisoTocado(configuracao.modResults.contents)
    return configuracao
  })
