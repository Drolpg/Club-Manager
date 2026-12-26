const { join, resolve } = require('node:path')

const {
  caminhoDoFirebase,
  lerArgumentos,
  lerConfiguracao,
  textoDaConfiguracao,
  validarRelease,
} = require('./configuracao')

const RAIZ = resolve('/projetos/clube')
const FORA = resolve('/cofre')
const SHA = Array.from({ length: 32 }, () => 'AB').join(':')
const FIREBASE = JSON.stringify({
  project_info: { project_id: 'projeto-marcado' },
  client: [
    {
      client_info: { android_client_info: { package_name: 'app.clubmanager' } },
      api_key: [{ current_key: 'chave-marcada' }],
    },
  ],
})

const VALORES = {
  EXPO_PUBLIC_API_URL: 'https://clube.exemplo.org',
  GOOGLE_SERVICES_JSON: join(FORA, 'google-services.json'),
  CM_ASSINATURA_ARQUIVO: join(FORA, 'chave.p12'),
  CM_ASSINATURA_ALIAS: 'clubmanager',
  CM_ASSINATURA_SHA256: SHA,
}

function erros({ valores = {}, firebase = FIREBASE, ...resto } = {}) {
  return validarRelease({
    valores: { ...VALORES, ...valores },
    ensaio: false,
    raiz: RAIZ,
    arquivo: join(FORA, 'release.conf'),
    pacote: 'app.clubmanager',
    versionCode: 1,
    ler: (caminho) => {
      if (caminho === VALORES.GOOGLE_SERVICES_JSON) return firebase
      if (caminho === VALORES.CM_ASSINATURA_ARQUIVO) return 'conteudo-da-chave-marcado'
      return null
    },
    ...resto,
  })
}

describe('configuração da release', () => {
  it('aceita a configuração completa', () => {
    expect(erros()).toEqual([])
  })

  it.each([
    ['sem endereço', { valores: { EXPO_PUBLIC_API_URL: '' } }, /EXPO_PUBLIC_API_URL.*falta/i],
    ['com http', { valores: { EXPO_PUBLIC_API_URL: 'http://clube.exemplo.org' } }, /https:\/\//],
    ['com endereço IP', { valores: { EXPO_PUBLIC_API_URL: 'https://10.0.2.2' } }, /domínio público/],
    ['com domínio reservado', { valores: { EXPO_PUBLIC_API_URL: 'https://a.invalid' } }, /reservado.*--ens/],
    ['com domínio de exemplo', { valores: { EXPO_PUBLIC_API_URL: 'https://a.example.com' } }, /reservado/],
    ['com código de versão zero', { versionCode: 0 }, /versionCode/],
    ['com código de versão quebrado', { versionCode: 1.5 }, /versionCode/],
    ['sem Firebase', { valores: { GOOGLE_SERVICES_JSON: '' } }, /GOOGLE_SERVICES_JSON.*falta/i],
    ['com Firebase ausente', { valores: { GOOGLE_SERVICES_JSON: join(FORA, 'x.json') } }, /Firebase.*achado/],
    ['com Firebase ilegível', { firebase: '{' }, /Firebase.*não.*lido/i],
    ['com Firebase de outro app', { firebase: '{"client":[]}' }, /Firebase.*app\.clubmanager/],
    ['sem a chave', { valores: { CM_ASSINATURA_ARQUIVO: '' } }, /CM_ASSINATURA_ARQUIVO.*falta/i],
    ['com chave ausente', { valores: { CM_ASSINATURA_ARQUIVO: join(FORA, 'x.p12') } }, /chave.*não.*ach/],
    ['com caminho relativo', { valores: { CM_ASSINATURA_ARQUIVO: 'chave.p12' } }, /caminho completo/],
    ['sem o nome da chave', { valores: { CM_ASSINATURA_ALIAS: '' } }, /CM_ASSINATURA_ALIAS.*falta/i],
    ['sem a impressão', { valores: { CM_ASSINATURA_SHA256: '' } }, /CM_ASSINATURA_SHA256.*falta/i],
    ['com impressão malformada', { valores: { CM_ASSINATURA_SHA256: 'AB:CD' } }, /32 pares/],
    ['com a chave no repositório', { valores: { CM_ASSINATURA_ARQUIVO: join(RAIZ, 'x.p12') } }, /fora do/],
    ['com a configuração no repositório', { arquivo: join(RAIZ, 'mobile', 'r.conf') }, /fora do repositório/],
  ])('para %s', (_caso, mudanca, mensagem) => {
    const achados = erros(mudanca)
    expect(achados).toHaveLength(1)
    expect(achados[0]).toMatch(mensagem)
  })

  it('no ensaio, aceita o domínio reservado e a falta do Firebase, e nada mais', () => {
    const valores = { EXPO_PUBLIC_API_URL: 'https://app.example.invalid', GOOGLE_SERVICES_JSON: undefined }
    expect(erros({ ensaio: true, valores })).toEqual([])
    const comHttp = { ...valores, EXPO_PUBLIC_API_URL: 'http://app.example.invalid' }
    expect(erros({ ensaio: true, valores: comHttp })).toHaveLength(1)
  })

  it('não mostra o conteúdo dos arquivos nem o valor errado nas mensagens', () => {
    const tudo = erros({
      firebase: FIREBASE.replace('app.clubmanager', 'outro.pacote'),
      valores: {
        EXPO_PUBLIC_API_URL: 'https://pessoa:segredo-marcado@clube.exemplo.org',
        CM_ASSINATURA_SHA256: 'x',
      },
    }).join('\n')
    expect(tudo).not.toMatch(/marcad|outro\.pacote/)
  })
})

describe('arquivo de configuração', () => {
  it('lê as linhas NOME=valor, com comentários, linhas vazias e quebras do Windows', () => {
    const doEndereco = 'EXPO_PUBLIC_API_URL = https://clube.exemplo.org '
    const linhas = ['\uFEFF# nota', '', doEndereco, 'CM_ASSINATURA_ALIAS=a=b', '']
    const texto = linhas.join('\r\n')
    expect(lerConfiguracao(texto)).toEqual({
      valores: { EXPO_PUBLIC_API_URL: 'https://clube.exemplo.org', CM_ASSINATURA_ALIAS: 'a=b' },
      erros: [],
    })
  })

  it.each([
    ['CM_ASSINATURA_SENHA=segredo-marcado', /senha.*nunca/i],
    ['OUTRO_NOME=segredo-marcado', /linha 1.*não conheço/i],
    ['texto solto segredo-marcado', /linha 1/],
    ['CM_ASSINATURA_ALIAS=a\nCM_ASSINATURA_ALIAS=segredo-marcado', /CM_ASSINATURA_ALIAS.*duas vezes/],
  ])('recusa sem repetir o valor: %s', (texto, mensagem) => {
    const { erros: achados } = lerConfiguracao(texto)
    expect(achados).toHaveLength(1)
    expect(achados[0]).toMatch(mensagem)
    expect(achados[0]).not.toContain('marcado')
  })

  it('o texto gravado é lido de volta igual e não tem lugar para a senha', () => {
    const texto = textoDaConfiguracao(VALORES)
    expect(lerConfiguracao(texto)).toEqual({ valores: VALORES, erros: [] })
    expect(texto).not.toMatch(/^CM_ASSINATURA_SENHA/m)
  })

  it('acha o caminho do Firebase no .env.local e ignora o resto', () => {
    const pasta = resolve('/projetos/clube/mobile')
    const alvo = resolve('/cofre/g.json')
    expect(caminhoDoFirebase(`OUTRA=x\nGOOGLE_SERVICES_JSON="${alvo}"\n`, pasta)).toBe(alvo)
    expect(caminhoDoFirebase('GOOGLE_SERVICES_JSON=./g.json\r\n', pasta)).toBe(join(pasta, 'g.json'))
    expect(caminhoDoFirebase('OUTRA=x\n', pasta)).toBeNull()
  })
})

describe('argumentos do comando', () => {
  it('por padrão, gera o APK dos celulares de hoje', () => {
    expect(lerArgumentos(['--configuracao', 'a.conf'])).toEqual({
      opcoes: { configuracao: 'a.conf', formato: 'apk', arquiteturas: ['arm64-v8a'], ensaio: false },
      erros: [],
    })
  })

  it('aceita o formato, as arquiteturas e o ensaio', () => {
    const linha = '--ensaio --configuracao a --formato aab --arquiteturas arm64-v8a,x86_64'.split(' ')
    expect(lerArgumentos(linha).opcoes).toEqual({
      configuracao: 'a',
      formato: 'aab',
      arquiteturas: ['arm64-v8a', 'x86_64'],
      ensaio: true,
    })
  })

  it.each([
    [[], /--configuracao/],
    [['--configuracao'], /--configuracao/],
    [['--configuracao', 'a', '--formato', 'zip'], /--formato/],
    [['--configuracao', 'a', '--arquiteturas', 'arm64-v8a&calc'], /--arquiteturas/],
    [['--configuracao', 'a', '--senha', 'segredo-marcado'], /Não conheço.*--senha/],
  ])('recusa %j', (linha, mensagem) => {
    const { erros: achados } = lerArgumentos(linha)
    expect(achados).toHaveLength(1)
    expect(achados[0]).toMatch(mensagem)
    expect(achados[0]).not.toContain('marcado')
  })
})
