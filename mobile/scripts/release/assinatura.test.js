const { conferirAssinatura, lerDoApksigner, lerDoKeytool } = require('./assinatura')

const impressao = (par, pares) => Array.from({ length: pares }, () => par).join(':')
const ESPERADA = impressao('AB', 32)
const DEPURACAO = impressao('CD', 32)

const DO_APKSIGNER = [
  'Signer #1 certificate DN: CN=Club Manager',
  `Signer #1 certificate SHA-256 digest: ${'ab'.repeat(32)}`,
  `Signer #1 certificate SHA-1 digest: ${'12'.repeat(20)}`,
  `Signer #1 certificate MD5 digest: ${'34'.repeat(16)}`,
].join('\r\n')

const DO_KEYTOOL = [
  'Certificate fingerprints:',
  `\t SHA1: ${impressao('12', 20)}`,
  `\t SHA256: ${ESPERADA}`,
  'Signature algorithm name: SHA256withRSA',
].join('\r\n')

const conferir = (resto = {}) =>
  conferirAssinatura({
    integro: true,
    impressoes: lerDoApksigner(DO_APKSIGNER),
    esperada: ESPERADA,
    depuracao: DEPURACAO,
    ...resto,
  })

describe('assinatura do arquivo pronto', () => {
  it.each([
    ['apksigner', lerDoApksigner(DO_APKSIGNER)],
    ['keytool', lerDoKeytool(DO_KEYTOOL)],
  ])('aceita a chave esperada, lida pelo %s, e mostra as impressões', (_nome, impressoes) => {
    expect(conferir({ impressoes })).toEqual({ erros: [], sha1: impressao('12', 20), sha256: ESPERADA })
  })

  it('reprova a assinatura que falta ou foi adulterada, mesmo com o certificado certo', () => {
    expect(conferir({ integro: false }).erros).toEqual([expect.stringMatching(/falta ou não confere/)])
  })

  it('reprova outra chave', () => {
    const { erros } = conferir({ esperada: impressao('EF', 32) })
    expect(erros).toEqual([expect.stringMatching(/CM_ASSINATURA_SHA256/)])
  })

  it('reprova a chave de depuração, mesmo que a configuração a espere', () => {
    expect(conferir({ depuracao: ESPERADA }).erros).toEqual([expect.stringMatching(/pública de depuração/)])
  })

  it('reprova sem certificado lido ou com mais de um', () => {
    expect(conferir({ impressoes: lerDoApksigner('') }).erros).toHaveLength(1)
    const dois = { sha1: [], sha256: [ESPERADA, DEPURACAO] }
    expect(conferir({ impressoes: dois }).erros).toHaveLength(1)
  })
})
