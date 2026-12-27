// A release nunca é assinada com a chave pública de depuração (ADR-029). O build de depuração não muda.
const { withAppBuildGradle } = require('expo/config-plugins')

const { comAssinaturaDeRelease } = require('./app-build-gradle')

module.exports = (config) =>
  withAppBuildGradle(config, (configuracao) => {
    configuracao.modResults.contents = comAssinaturaDeRelease(configuracao.modResults.contents)
    return configuracao
  })
