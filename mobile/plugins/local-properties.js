// Grava ou troca o cmake.dir no conteúdo de um local.properties, com barras normais.
// Sem diretório, nada muda.
function comCmakeDir(conteudo, diretorio) {
  if (!diretorio) return conteudo
  const linha = `cmake.dir=${diretorio.replace(/\\/g, '/')}`
  const outras = conteudo.split('\n').filter((atual) => atual !== '' && !atual.startsWith('cmake.dir='))
  return [...outras, linha].join('\n') + '\n'
}

module.exports = { comCmakeDir }
