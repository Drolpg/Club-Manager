import { criarClientes, resultado } from './cliente'
import { ErroDaApi } from './erros'

type Pedido = { url: string; metodo: string; autorizacao: string | null }

function simularApi(respostas: Record<string, () => Response | Promise<Response>>) {
  const pedidos: Pedido[] = []
  const fetchFalso = jest.fn(async (entrada: Request) => {
    const url = new URL(entrada.url)
    const autorizacao = entrada.headers.get('Authorization')
    pedidos.push({ url: url.pathname, metodo: entrada.method, autorizacao })
    const responder = respostas[`${entrada.method} ${url.pathname}`]
    if (!responder) throw new TypeError('Network request failed')
    return responder()
  })
  return { pedidos, fetchFalso }
}

function json(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })
}

const ENDERECO = 'http://localhost:8000'

function clientes(
  fetchFalso: (pedido: Request) => Promise<Response>,
  { token = null as string | null, aoNaoAutenticado = jest.fn() } = {},
) {
  return criarClientes({ endereco: ENDERECO, lerToken: () => token, aoNaoAutenticado, fetch: fetchFalso })
}

const SEM_CONTEUDO = () => new Response(null, { status: 204 })
const NAO_AUTENTICADO = { error: { code: 'NOT_AUTHENTICATED', message: 'Não autenticado.', details: null } }

describe('cliente da API', () => {
  it('a rota aberta nunca leva o token, mesmo com token guardado', async () => {
    const marca = () => json(200, { nome_do_clube: 'X' })
    const { pedidos, fetchFalso } = simularApi({ 'GET /api/v1/marca/': marca })
    const { aberta } = clientes(fetchFalso, { token: 'cma_token' })
    await resultado(aberta.GET('/api/v1/marca/'))
    expect(pedidos).toEqual([{ url: '/api/v1/marca/', metodo: 'GET', autorizacao: null }])
  })

  it('a rota logada leva o token no cabeçalho de autorização', async () => {
    const { pedidos, fetchFalso } = simularApi({
      'GET /api/v1/acesso/app/sessao/': () => json(200, { usuario: { nome: 'Ana' } }),
    })
    const { logada } = clientes(fetchFalso, { token: 'cma_token' })
    const dados = await resultado(logada.GET('/api/v1/acesso/app/sessao/'))
    expect(dados).toEqual({ usuario: { nome: 'Ana' } })
    expect(pedidos[0]?.autorizacao).toBe('Bearer cma_token')
  })

  it('sem token guardado, a rota logada vai sem o cabeçalho', async () => {
    const { pedidos, fetchFalso } = simularApi({ 'DELETE /api/v1/acesso/app/sessao/': SEM_CONTEUDO })
    const { logada } = clientes(fetchFalso)
    await expect(resultado(logada.DELETE('/api/v1/acesso/app/sessao/'))).resolves.toBeUndefined()
    expect(pedidos[0]?.autorizacao).toBeNull()
  })

  it('o envelope de erro vira ErroDaApi com código, mensagem e detalhes', async () => {
    const mensagem = 'Usuário ou senha inválidos.'
    const corpo = { error: { code: 'CREDENCIAIS_INVALIDAS', message: mensagem, details: null } }
    const { fetchFalso } = simularApi({ 'POST /api/v1/acesso/app/sessao/': () => json(401, corpo) })
    const { aberta } = clientes(fetchFalso)
    const instalacao_id = '0190a0b0-0000-4000-8000-000000000000'
    const aparelho = { instalacao_id, plataforma: 'ANDROID', modelo: 'Pixel' }
    const pedido = aberta.POST('/api/v1/acesso/app/sessao/', {
      body: { identificador: 'ana', senha: 'x', aparelho: aparelho as never },
    })
    const esperado = new ErroDaApi(401, 'CREDENCIAIS_INVALIDAS', mensagem, null)
    await expect(resultado(pedido)).rejects.toEqual(esperado)
  })

  it('resposta sem envelope vira UNEXPECTED_RESPONSE', async () => {
    const { fetchFalso } = simularApi({ 'GET /api/v1/marca/': () => new Response('<html>', { status: 502 }) })
    const { aberta } = clientes(fetchFalso)
    await expect(resultado(aberta.GET('/api/v1/marca/'))).rejects.toMatchObject({
      status: 502,
      codigo: 'UNEXPECTED_RESPONSE',
    })
  })

  it('falha de rede vira NETWORK_ERROR', async () => {
    const { fetchFalso } = simularApi({})
    const { aberta } = clientes(fetchFalso)
    const esperado = { status: 0, codigo: 'NETWORK_ERROR' }
    await expect(resultado(aberta.GET('/api/v1/marca/'))).rejects.toMatchObject(esperado)
  })

  it('um 401 na rota logada avisa a sessão; na rota aberta, não', async () => {
    const { fetchFalso } = simularApi({
      'GET /api/v1/acesso/app/sessao/': () => json(401, NAO_AUTENTICADO),
      'GET /api/v1/marca/': () => json(401, NAO_AUTENTICADO),
    })
    const aoNaoAutenticado = jest.fn()
    const { aberta, logada } = clientes(fetchFalso, { token: 'cma_x', aoNaoAutenticado })
    const naMarca = resultado(aberta.GET('/api/v1/marca/'))
    await expect(naMarca).rejects.toMatchObject({ codigo: 'NOT_AUTHENTICATED' })
    expect(aoNaoAutenticado).not.toHaveBeenCalled()
    await expect(resultado(logada.GET('/api/v1/acesso/app/sessao/'))).rejects.toMatchObject({ status: 401 })
    expect(aoNaoAutenticado).toHaveBeenCalledTimes(1)
  })

  it('descarta a resposta de um pedido feito com um token que já não é o guardado', async () => {
    let liberar: (resposta: Response) => void = () => undefined
    const { fetchFalso } = simularApi({
      'GET /api/v1/acesso/app/sessao/': () => new Promise<Response>((resolver) => (liberar = resolver)),
    })
    let token: string | null = 'cma_de_A'
    const aoNaoAutenticado = jest.fn()
    const lerToken = () => token
    const { logada } = criarClientes({ endereco: ENDERECO, lerToken, aoNaoAutenticado, fetch: fetchFalso })
    const pedido = resultado(logada.GET('/api/v1/acesso/app/sessao/'))
    await new Promise((resolver) => setTimeout(resolver, 0))
    token = null
    liberar(json(401, NAO_AUTENTICADO))
    await expect(pedido).rejects.toMatchObject({ codigo: 'SESSAO_TROCADA' })
    expect(aoNaoAutenticado).not.toHaveBeenCalled()
  })

  it('aceita a resposta de outra implementação de fetch, como a do Expo no aparelho', async () => {
    // No aparelho, a resposta do fetch do Expo não é instância do Response global.
    function respostaDeOutraImplementacao(status: number, corpo: unknown) {
      const texto = JSON.stringify(corpo)
      return {
        ok: status >= 200 && status < 300,
        status,
        headers: new Headers({ 'Content-Type': 'application/json' }),
        text: async () => texto,
        json: async () => JSON.parse(texto),
        clone() {
          return this
        },
      } as unknown as Response
    }
    const corpo = { usuario: { nome: 'Ana' } }
    const fetchDoAparelho = jest.fn(async () => respostaDeOutraImplementacao(200, corpo))
    const { logada } = clientes(fetchDoAparelho, { token: 'cma_x' })
    await expect(resultado(logada.GET('/api/v1/acesso/app/sessao/'))).resolves.toEqual(corpo)
  })
})
