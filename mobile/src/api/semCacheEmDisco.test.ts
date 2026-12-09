import { criarClientes, resultado } from './cliente'

// No Android, o cliente HTTP do sistema grava respostas num cache em disco, que continua lá depois de sair.
// Todo pedido do app diz "no-store", e o sistema não guarda a resposta (RNF-17, ADR-025).
describe('respostas da API fora do cache em disco', () => {
  it.each(['aberta', 'logada'] as const)('a instância %s pede para não guardar a resposta', async (qual) => {
    const cabecalhos: (string | null)[] = []
    const fetchFalso = jest.fn(async (pedido: Request) => {
      cabecalhos.push(pedido.headers.get('Cache-Control'))
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } })
    })
    const clientes = criarClientes({
      endereco: 'http://localhost:8000',
      lerToken: () => 'cma_token',
      aoNaoAutenticado: jest.fn(),
      fetch: fetchFalso,
    })
    await resultado(clientes[qual].GET('/api/v1/marca/'))
    expect(cabecalhos).toEqual(['no-store'])
  })
})
