// Cria a chave que assina as releases e a configuração que o comando de release lê (ADR-029). A senha chega
// ao keytool pelo ambiente só do processo dele: nunca em argumento, arquivo, log ou variável da sessão.
const { createHash } = require('node:crypto')
const { existsSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { parseArgs } = require('node:util')

const { lerEnderecoPublico } = require('../../plugins/endereco-publico')
const { textoDaConfiguracao } = require('./configuracao')

const ALIAS = 'clubmanager'
const VARIAVEL = 'CM_SENHA_DA_CHAVE'

function impressao(algoritmo, certificado) {
  const digitos = createHash(algoritmo).update(certificado).digest('hex').toUpperCase()
  return digitos.match(/../g).join(':')
}

function lerOpcoesDaChave(linha) {
  let valores
  try {
    const texto = { type: 'string' }
    const options = { pasta: texto, endereco: texto, 'env-local': texto }
    valores = parseArgs({ args: linha, options }).values
  } catch {
    throw new Error('Só existem as opções --pasta, --endereco e --env-local. A senha é perguntada na tela.')
  }
  if (!valores.pasta) throw new Error('Diga onde guardar a chave: --pasta <pasta fora do repositório>.')
  if (!lerEnderecoPublico(valores.endereco)) {
    throw new Error('Diga o endereço do sistema, com https:// e um domínio público: --endereco <endereço>.')
  }
  if (!valores['env-local']) {
    throw new Error('Diga o .env.local que aponta para o arquivo do Firebase: --env-local <caminho>.')
  }
  return { pasta: valores.pasta, endereco: valores.endereco, envLocal: valores['env-local'] }
}

function criarChave({ pasta, senha, endereco, firebase, keytool, ambiente, executar }) {
  const arquivo = join(pasta, 'club-manager.p12')
  const configuracao = join(pasta, 'release.conf')
  for (const caminho of [arquivo, configuracao]) {
    if (existsSync(caminho)) {
      throw new Error(`${caminho} já existe. Sem a chave antiga, ninguém atualiza o app: nada foi mudado.`)
    }
  }
  const semSenhas = Object.entries(ambiente).filter(([nome]) => !/^CM_ASSINATURA_/i.test(nome))
  const doKeytool = { ...Object.fromEntries(semSenhas), [VARIAVEL]: senha }
  const rodar = (args) => {
    const { codigo, saida } = executar(keytool, args, doKeytool)
    if (codigo !== 0) throw new Error(`O keytool falhou (código ${codigo}) e a chave não está pronta.`)
    return saida
  }
  const daChave = ['-keystore', arquivo, '-alias', ALIAS, '-storepass:env', VARIAVEL]
  // O nome do certificado é neutro: a identidade do clube não entra no build (RNF-12).
  const forma = ['-dname', 'CN=Club Manager', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000']
  rodar(['-genkeypair', '-storetype', 'PKCS12', ...daChave, ...forma])
  const certificado = rodar(['-exportcert', ...daChave])
  const sha1 = impressao('sha1', certificado)
  const sha256 = impressao('sha256', certificado)
  const valores = {
    EXPO_PUBLIC_API_URL: endereco,
    GOOGLE_SERVICES_JSON: firebase,
    CM_ASSINATURA_ARQUIVO: arquivo,
    CM_ASSINATURA_ALIAS: ALIAS,
    CM_ASSINATURA_SHA256: sha256,
  }
  writeFileSync(configuracao, textoDaConfiguracao(valores), { flag: 'wx' })
  return { arquivo, configuracao, sha1, sha256 }
}

module.exports = { criarChave, lerOpcoesDaChave }
