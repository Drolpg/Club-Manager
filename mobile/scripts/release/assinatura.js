// Confere a assinatura do arquivo pronto. As impressões são públicas; as da chave real não entram no git.
const naForma = (digitos) => (digitos.toUpperCase().match(/../g) ?? []).join(':')

const soDigitos = (impressao) => impressao.replace(/:/g, '').toUpperCase()

const achar = (saida, forma) => [...saida.matchAll(new RegExp(forma, 'g'))].map(([, achado]) => achado)

function lerDoApksigner(saida) {
  const ler = (nome) => achar(saida, `certificate ${nome} digest: ([0-9a-f]+)`)
  return { sha1: ler('SHA-1'), sha256: ler('SHA-256') }
}

function lerDoKeytool(saida) {
  const ler = (nome) => achar(saida, `${nome}: ([0-9A-F:]{59,})`).map(soDigitos)
  return { sha1: ler('SHA1'), sha256: ler('SHA256') }
}

/**
 * Compara o certificado do arquivo com o esperado. `integro` diz se a ferramenta do formato (apksigner no
 * APK, jarsigner no AAB) aprovou a assinatura; `depuracao` é a impressão da chave pública que o Expo gera.
 */
function conferirAssinatura({ integro, impressoes, esperada, depuracao }) {
  if (!integro) return { erros: ['A assinatura falta ou não confere com o conteúdo.'] }
  const sha256 = [...new Set(impressoes.sha256.map(soDigitos))]
  if (sha256.length !== 1) return { erros: ['Esperava um certificado só na assinatura.'] }
  const erros = []
  if (sha256[0] === soDigitos(depuracao)) erros.push('A assinatura é a da chave pública de depuração.')
  if (sha256[0] !== soDigitos(esperada)) {
    erros.push('A impressão da assinatura não é a CM_ASSINATURA_SHA256 da configuração.')
  }
  return { erros, sha1: naForma(soDigitos(impressoes.sha1[0] ?? '')), sha256: naForma(sha256[0]) }
}

module.exports = { conferirAssinatura, lerDoApksigner, lerDoKeytool }
