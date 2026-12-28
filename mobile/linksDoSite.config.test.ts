// Os App Links: só os caminhos que o app trata, só no domínio do build e com a verificação do Android.
import configuracaoDoApp from './app.config'

const original = process.env.EXPO_PUBLIC_API_URL

afterEach(() => {
  if (original === undefined) delete process.env.EXPO_PUBLIC_API_URL
  else process.env.EXPO_PUBLIC_API_URL = original
})

function filtrosCom(endereco: string) {
  process.env.EXPO_PUBLIC_API_URL = endereco
  return configuracaoDoApp().android?.intentFilters
}

describe('links do site que o app abre', () => {
  it('declara os três caminhos no domínio do build, com verificação automática', () => {
    const doSite = (pathPrefix: string) => ({ scheme: 'https', host: 'clube.exemplo.org', pathPrefix })
    expect(filtrosCom('https://Clube.exemplo.org/')).toEqual([
      {
        action: 'VIEW',
        autoVerify: true,
        category: ['BROWSABLE', 'DEFAULT'],
        data: [doSite('/convite/'), doSite('/verificar/'), doSite('/redefinir-senha/')],
      },
    ])
  })

  it('deixa no navegador a troca de e-mail e o resto do site', () => {
    expect(JSON.stringify(filtrosCom('https://clube.exemplo.org'))).not.toMatch(/confirmar-email|"\/"/)
  })

  // O botão do aviso de versão voltaria para o próprio app.
  it('deixa no navegador a página do aplicativo', () => {
    const dados = filtrosCom('https://clube.exemplo.org')?.flatMap(({ data }) => data)
    const caminhos = dados as { pathPrefix: string }[]
    expect(caminhos).toHaveLength(3)
    expect(caminhos.filter(({ pathPrefix }) => '/aplicativo'.startsWith(pathPrefix))).toEqual([])
  })

  it.each([[''], ['http://localhost:8000'], ['http://10.0.0.2:8000'], ['https://clube.exemplo.org:8443']])(
    'sem domínio público (%j), não declara nenhum',
    (endereco) => {
      expect(filtrosCom(endereco)).toBeUndefined()
    },
  )
})
