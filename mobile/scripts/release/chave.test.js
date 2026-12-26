const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

const { criarChave, lerOpcoesDaChave } = require('./chave')
const { lerConfiguracao } = require('./configuracao')

const SENHA = 'frase longa marcada'

describe('chave da release', () => {
  let pasta
  let chamadas

  beforeEach(() => {
    pasta = mkdtempSync(join(tmpdir(), 'chave-'))
    chamadas = []
  })

  afterEach(() => rmSync(pasta, { recursive: true, force: true }))

  // Faz o papel do keytool: grava a chave ou devolve o certificado dela.
  const executar = (programa, args, ambiente) => {
    chamadas.push({ programa, args, ambiente })
    if (args[0] === '-genkeypair') writeFileSync(args[args.indexOf('-keystore') + 1], 'chave')
    return { codigo: 0, saida: Buffer.from(args[0] === '-exportcert' ? 'certificado' : '') }
  }
  const criar = (resto = {}) =>
    criarChave({
      pasta,
      senha: SENHA,
      endereco: 'https://clube.exemplo.org',
      firebase: join(pasta, 'g.json'),
      keytool: 'keytool',
      ambiente: { Path: 'x', CM_ASSINATURA_SENHA: 'antiga' },
      executar,
      ...resto,
    })

  it('cria a chave PKCS12 com RSA e a validade decididas, sem a senha nos argumentos', () => {
    criar()
    const { args } = chamadas[0]
    expect(args.join(' ')).toMatch(/-storetype PKCS12 .*-keyalg RSA -keysize 2048 -validity 10000/)
    expect(args[args.indexOf('-storepass:env') + 1]).toBe('CM_SENHA_DA_CHAVE')
    for (const chamada of chamadas) {
      expect(chamada.args.join(' ')).not.toContain('marcada')
      expect(chamada.ambiente).toEqual({ Path: 'x', CM_SENHA_DA_CHAVE: SENHA })
    }
    expect(process.env.CM_SENHA_DA_CHAVE).toBeUndefined()
  })

  it('devolve as impressões do certificado e grava a configuração sem a senha', () => {
    const { sha1, sha256, configuracao } = criar()
    // Calculadas à parte sobre o texto `certificado`.
    expect(sha1).toMatch(/^([0-9A-F]{2}:){19}[0-9A-F]{2}$/)
    expect(sha256).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/)
    const texto = readFileSync(configuracao, 'utf8')
    expect(texto).not.toContain('marcada')
    expect(lerConfiguracao(texto)).toEqual({
      valores: {
        EXPO_PUBLIC_API_URL: 'https://clube.exemplo.org',
        GOOGLE_SERVICES_JSON: join(pasta, 'g.json'),
        CM_ASSINATURA_ARQUIVO: join(pasta, 'club-manager.p12'),
        CM_ASSINATURA_ALIAS: 'clubmanager',
        CM_ASSINATURA_SHA256: sha256,
      },
      erros: [],
    })
  })

  it.each(['club-manager.p12', 'release.conf'])('nunca escreve por cima de um %s que já existe', (nome) => {
    writeFileSync(join(pasta, nome), 'original')
    expect(() => criar()).toThrow(/já existe/)
    expect(chamadas).toEqual([])
    expect(readFileSync(join(pasta, nome), 'utf8')).toBe('original')
  })

  it('para quando o keytool falha, sem gravar a configuração', () => {
    expect(() => criar({ executar: () => ({ codigo: 1, saida: Buffer.from('') }) })).toThrow(/keytool/)
    expect(() => readFileSync(join(pasta, 'release.conf'))).toThrow()
  })
})

describe('opções da criação da chave', () => {
  const ENDERECO = 'https://clube.exemplo.org'
  const COMPLETA = ['--pasta', '/cofre', '--endereco', ENDERECO, '--env-local', '/m/.env.local']

  it('lê a pasta, o endereço e de onde vem o caminho do Firebase', () => {
    expect(lerOpcoesDaChave(COMPLETA)).toEqual({
      pasta: '/cofre',
      endereco: ENDERECO,
      envLocal: '/m/.env.local',
    })
  })

  it.each([
    [COMPLETA.slice(2), /--pasta/],
    [COMPLETA.slice(0, 4), /--env-local/],
    [['--pasta', '/c', '--endereco', 'http://a.org', '--env-local', '/m'], /https/],
    [[...COMPLETA, '--senha', 'segredo-marcado'], /senha é perguntada/],
  ])('recusa %j', (linha, mensagem) => {
    expect(() => lerOpcoesDaChave(linha)).toThrow(mensagem)
    expect(() => lerOpcoesDaChave(linha)).not.toThrow(/marcado/)
  })
})
