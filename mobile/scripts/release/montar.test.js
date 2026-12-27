const {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require('node:fs')
const { tmpdir } = require('node:os')
const { dirname, join } = require('node:path')

const { manifestoDeExemplo } = require('./exemplos')
const { montarRelease } = require('./montar')

const SENHA = 'senha-marcada-da-chave'
const DIGITOS = 'ab'.repeat(32)
const IMPRESSAO = DIGITOS.toUpperCase().match(/../g).join(':')
const APP = {
  version: '1.0.0',
  scheme: 'clubmanager',
  android: { package: 'app.clubmanager', versionCode: 1 },
}

describe('comando de release', () => {
  let base
  let mobile
  let cofre
  let chamadas
  let tela
  let mudar

  const gravar = (caminho, texto) => {
    mkdirSync(dirname(caminho), { recursive: true })
    writeFileSync(caminho, texto)
  }
  const configurar = (mudancas = {}) => {
    const valores = {
      EXPO_PUBLIC_API_URL: 'https://clube.exemplo.org',
      GOOGLE_SERVICES_JSON: join(cofre, 'g.json'),
      CM_ASSINATURA_ARQUIVO: join(cofre, 'chave.p12'),
      CM_ASSINATURA_ALIAS: 'clubmanager',
      CM_ASSINATURA_SHA256: IMPRESSAO,
      ...mudancas,
    }
    const linhas = Object.entries(valores).map(([nome, valor]) => `${nome}=${valor}`)
    gravar(join(cofre, 'release.conf'), linhas.join('\n'))
  }

  beforeEach(() => {
    base = mkdtempSync(join(tmpdir(), 'montar-'))
    mobile = join(base, 'repositorio', 'mobile')
    cofre = join(base, 'cofre')
    mkdirSync(mobile, { recursive: true })
    chamadas = []
    tela = ''
    mudar = {}
    const cliente = { client_info: { android_client_info: { package_name: 'app.clubmanager' } } }
    gravar(join(cofre, 'g.json'), JSON.stringify({ client: [cliente], chave: 'firebase-marcado' }))
    gravar(join(cofre, 'chave.p12'), 'conteudo-marcado-da-chave')
    configurar()
  })

  afterEach(() => rmSync(base, { recursive: true, force: true }))

  const passoDe = (args) => {
    if (args.includes('config')) return 'ler'
    if (args.includes('prebuild')) return 'gerar'
    if (args.some((arg) => arg.startsWith(':app:'))) return 'compilar'
    if (args.includes('verify')) return 'apksigner'
    if (args.includes('-verify')) return 'jarsigner'
    if (args.includes('-printcert')) return 'certificado'
    if (args.includes('-list')) return 'depuracao'
    if (args.includes('dump')) return 'manifesto'
    if (args.includes('--list')) return 'lista'
    return 'extrair'
  }

  // Faz o papel do Expo, do Gradle e das ferramentas do Android, com os arquivos que eles deixariam.
  const passos = {
    ler: () => JSON.stringify(APP),
    gerar: () => {
      const ligado = 'android.enableMinifyInReleaseBuilds=true\n'
      gravar(join(mobile, 'android', 'gradle.properties'), mudar.gradle ?? ligado)
    },
    compilar: ({ args }) => {
      const saidas = join(mobile, 'android', 'app', 'build', 'outputs')
      const aab = args.includes(':app:bundleRelease')
      const tipo = aab ? 'bundle/release/app-release.aab' : 'apk/release/app-release.apk'
      gravar(join(saidas, tipo), 'aplicativo')
      gravar(join(saidas, 'mapping', 'release', 'mapping.txt'), 'mapa do R8')
    },
    apksigner: () =>
      [
        `Signer #1 certificate SHA-256 digest: ${DIGITOS}`,
        `Signer #1 certificate SHA-1 digest: ${'12'.repeat(20)}`,
      ].join('\n'),
    jarsigner: () => mudar.jarsigner ?? '\njar verified.\n',
    certificado: () => `SHA1: ${'12:'.repeat(19)}12\nSHA256: ${IMPRESSAO}\n`,
    depuracao: () => `SHA256: ${'CD:'.repeat(31)}CD\n`,
    manifesto: () => manifestoDeExemplo(mudar.manifesto),
    lista: () => 'lib/arm64-v8a/libapp.so\nassets/index.android.bundle\n',
    extrair: ({ cwd }) => {
      gravar(join(cwd, 'assets', 'index.android.bundle'), 'x https://clube.exemplo.org y')
      gravar(join(cwd, 'assets', 'app.config'), JSON.stringify({ extra: { pushDisponivel: true } }))
    },
  }

  const executar = (programa, args, opcoes) => {
    const passo = passoDe(args)
    chamadas.push({ passo, args, env: opcoes.env })
    if (mudar.falha === passo) return { codigo: 1, saida: '' }
    return { codigo: 0, saida: passos[passo]({ args, cwd: opcoes.cwd }) ?? '' }
  }

  const montar = (linha = [], resto = {}) =>
    montarRelease({
      linha: ['--configuracao', join(cofre, 'release.conf'), ...linha],
      mobile,
      sessao: { Path: 'x', CM_ASSINATURA_SENHA: SENHA },
      ferramentas: {
        sdk: 'sdk',
        java: 'java',
        jar: 'jar',
        keytool: 'keytool',
        jarsigner: 'jarsigner',
        aapt2: 'aapt2',
        apksigner: 'apksigner.jar',
      },
      obterSenha: async () => SENHA,
      executar,
      escrever: (texto) => (tela += texto),
      abrir: (_arquivo, senha) => senha === SENHA,
      ...resto,
    })
  const passosFeitos = () => chamadas.map(({ passo }) => passo)

  it('monta, confere e guarda o arquivo e o mapa do R8 fora do repositório', async () => {
    const pronto = await montar()
    expect(pronto).toBe(join(cofre, 'prontos', 'club-manager-1.0.0-1-arm64-v8a.apk'))
    expect(readFileSync(pronto, 'utf8')).toBe('aplicativo')
    expect(readFileSync(`${pronto}.mapping.txt`, 'utf8')).toBe('mapa do R8')
    expect(passosFeitos().slice(0, 3)).toEqual(['ler', 'gerar', 'compilar'])
    expect(tela).toContain('https://clube.exemplo.org')
    expect(tela).toContain('1.0.0 (código 1)')
    expect(tela).toContain(IMPRESSAO)
  })

  it('a senha chega só à compilação, pelo ambiente, e nada secreto aparece na tela', async () => {
    await montar()
    expect(JSON.stringify(chamadas.map(({ args }) => args))).not.toContain(SENHA)
    const comSenha = chamadas.filter(({ env }) => JSON.stringify(env).includes(SENHA))
    expect(comSenha.map(({ passo }) => passo)).toEqual(['compilar'])
    expect(tela).not.toMatch(/marcad/)
  })

  it('marca o arquivo de ensaio, na tela e no nome', async () => {
    expect(await montar(['--ensaio'])).toContain('ensaio-club-manager')
    expect(tela).toMatch(/ENSAIO/)
  })

  it.each([
    ['com http', { EXPO_PUBLIC_API_URL: 'http://clube.exemplo.org' }],
    ['com a senha no arquivo', { CM_ASSINATURA_SENHA: SENHA }],
  ])('%s, para antes de gerar e de perguntar a senha', async (_caso, mudancas) => {
    configurar(mudancas)
    const obterSenha = jest.fn()
    const erro = await montar([], { obterSenha }).catch((e) => e)
    expect(erro.message).toMatch(/^Release não iniciada/)
    expect(erro.message).not.toContain(SENHA)
    expect(obterSenha).not.toHaveBeenCalled()
    expect(passosFeitos()).not.toContain('gerar')
    expect(passosFeitos()).not.toContain('compilar')
  })

  it.each(['', 'errada'])('com a senha %j, para antes de gerar', async (senha) => {
    await expect(montar([], { obterSenha: async () => senha })).rejects.toThrow(/senha não abre a chave/)
    expect(passosFeitos()).toEqual(['ler'])
  })

  it('não compila com o R8 desligado', async () => {
    mudar.gradle = 'android.enableMinifyInReleaseBuilds=false\n'
    await expect(montar()).rejects.toThrow(/R8/)
    expect(passosFeitos()).toEqual(['ler', 'gerar'])
  })

  it.each([
    ['o manifesto depurável', { manifesto: { debuggable: 'true' } }, /depurável/],
    ['a assinatura que não confere', { falha: 'apksigner' }, /assinatura falta/],
    ['o manifesto ilegível', { falha: 'manifesto' }, /manifesto não pôde/],
    ['o JavaScript que falta', { falha: 'extrair' }, /JavaScript/],
  ])('com %s, diz que não pode ser distribuído e não entrega nada', async (_caso, mudancas, mensagem) => {
    Object.assign(mudar, mudancas)
    const erro = await montar().catch((e) => e)
    expect(erro.message).toMatch(/NÃO pode ser distribuído/)
    expect(erro.message).toMatch(mensagem)
    expect(existsSync(join(cofre, 'prontos'))).toBe(false)
  })

  it('no formato aab, verifica a assinatura e não só a lê', async () => {
    expect(await montar(['--formato', 'aab'])).toMatch(/\.aab$/)
    expect(passosFeitos()).toContain('jarsigner')
    rmSync(join(cofre, 'prontos'), { recursive: true })
    mudar.jarsigner = '\njar is unsigned.\n'
    await expect(montar(['--formato', 'aab'])).rejects.toThrow(/assinatura falta/)
  })

  it('não escreve por cima de uma versão já pronta', async () => {
    await montar()
    chamadas = []
    await expect(montar()).rejects.toThrow(/já existe.*versionCode/s)
    expect(passosFeitos()).toEqual(['ler'])
    expect(readdirSync(join(cofre, 'prontos'))).toHaveLength(2)
  })
})
