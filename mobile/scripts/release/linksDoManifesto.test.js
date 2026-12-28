const { manifestoDeExemplo } = require('./exemplos')
const { conferirManifesto } = require('./manifesto')

const ANDROID = 'http://schemas.android.com/apk/res/android'
const doSite = (pathPrefix) => ({ scheme: 'https', host: 'clube.exemplo.org', pathPrefix })
const CERTOS = [doSite('/convite/'), doSite('/verificar/'), doSite('/redefinir-senha/')]
const ESPERADO = {
  pacote: 'app.clubmanager',
  versionCode: 1,
  versionName: '1.0.0',
  esquema: 'clubmanager',
  filtros: [{ action: 'VIEW', autoVerify: true, data: CERTOS }],
}

const texto = ([nome, valor]) =>
  `              A: ${ANDROID}:${nome}(0x01010003)="${valor}" (Raw: "${valor}")`

function comFiltro(dados = CERTOS, verificado = true) {
  const filtro = [
    '          E: intent-filter (line=160)',
    ...(verificado ? [`            A: ${ANDROID}:autoVerify(0x010104ee)=true`] : []),
    ...dados.flatMap((dado) => ['            E: data (line=165)', ...Object.entries(dado).map(texto)]),
  ]
  return `${manifestoDeExemplo().trimEnd()}\n${filtro.join('\n')}\n`
}

describe('links do site no aplicativo pronto', () => {
  it('aceita só os links da configuração, com a verificação do Android', () => {
    expect(conferirManifesto(comFiltro(), ESPERADO)).toEqual([])
  })

  it.each([
    ['um caminho a menos', CERTOS.slice(1), 'Falta o link https://clube.exemplo.org/convite/.'],
    [
      'o site inteiro',
      [...CERTOS, { scheme: 'https', host: 'clube.exemplo.org' }],
      'Link inesperado: https://clube.exemplo.org.',
    ],
    [
      'outro domínio',
      [...CERTOS, { ...doSite('/convite/'), host: 'outro.org' }],
      'Link inesperado: https://outro.org/convite/.',
    ],
    [
      'outra forma de caminho',
      [...CERTOS, { scheme: 'https', host: 'clube.exemplo.org', pathPattern: '.*' }],
      'Link inesperado: https://clube.exemplo.org (pathPattern .*).',
    ],
  ])('reprova %s', (_caso, dados, erro) => {
    expect(conferirManifesto(comFiltro(dados), ESPERADO)).toEqual([erro])
  })

  it('reprova os links sem a verificação do Android', () => {
    const erros = conferirManifesto(comFiltro(CERTOS, false), ESPERADO)
    expect(erros).toEqual(['Os links do site estão sem a verificação do Android.'])
  })

  it('reprova a falta do filtro inteiro', () => {
    expect(conferirManifesto(manifestoDeExemplo(), ESPERADO)).toHaveLength(3)
  })

  it('sem links na configuração, https continua sendo um esquema inesperado', () => {
    const erros = conferirManifesto(comFiltro(), { ...ESPERADO, filtros: [] })
    expect(erros).toEqual(['Esquema inesperado: https.'])
  })
})
