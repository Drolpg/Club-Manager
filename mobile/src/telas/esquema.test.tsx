import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'

import { apiFalsa, json, semConteudo, sessaoAtual } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

const CONSULTA = 'POST /api/v1/acesso/app/convites/consultar/'

function rotas() {
  return {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    [CONSULTA]: semConteudo,
  }
}

// Abre o app como o sistema o abriria por um endereço do esquema clubmanager://, de outro app.
async function abrirPeloEndereco(api: ReturnType<typeof apiFalsa>, initialUrl: string) {
  jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => api.fetch(entrada as Request))
  return renderRouter('./src/app', { initialUrl })
}

function algumPedidoCom(api: ReturnType<typeof apiFalsa>, segredo: string): boolean {
  const naUrl = api.fetch.mock.calls.some(([pedido]) => pedido.url.includes(segredo))
  return naUrl || api.pedidos.some((pedido) => JSON.stringify(pedido.corpo ?? '').includes(segredo))
}

beforeEach(limparArmazenamento)

afterEach(() => {
  jest.restoreAllMocks()
})

describe('endereços do esquema do app', () => {
  it.each([
    ['/cadastro?token=abc123', '/abrir-link'],
    ['/verificacao?token=abc123', '/abrir-link'],
    ['/nova-senha?token=abc123', '/abrir-link'],
    ['/convite/abc123', '/entrar'],
  ])('fora da sessão, %s não abre tela com o token nem faz pedido com ele', async (endereco, destino) => {
    const api = apiFalsa(rotas())
    await abrirPeloEndereco(api, endereco)
    await waitFor(() => expect(screen).toHavePathname(destino))
    expect(screen.queryByText(/abc123/)).toBeNull()
    expect(algumPedidoCom(api, 'abc123')).toBe(false)
  })

  it('com um link colado em memória, a tela usa o token colado, nunca o do endereço', async () => {
    const api = apiFalsa(rotas())
    await abrirPeloEndereco(api, '/')
    await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
    const link = 'https://clube.exemplo.org/convite/meu-token'
    await fireEvent.changeText(await screen.findByLabelText('Link'), link)
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
    await screen.findByRole('header', { name: 'Cadastro' })
    await act(async () => router.navigate('/cadastro?token=token-de-fora'))
    expect(await screen.findByRole('header', { name: 'Cadastro' })).toBeOnTheScreen()
    await screen.findByRole('button', { name: 'Cadastrar' })
    const consultas = api.pedidos.filter((pedido) => pedido.rota === CONSULTA)
    expect(consultas.length).toBeGreaterThan(0)
    expect(consultas.every((pedido) => JSON.stringify(pedido.corpo) === '{"token":"meu-token"}')).toBe(true)
    expect(screen.queryByText(/token-de-fora/)).toBeNull()
    expect(algumPedidoCom(api, 'token-de-fora')).toBe(false)
  })

  it.each([
    ['/abrir-link'],
    ['/cadastro?token=abc123'],
    ['/verificacao'],
    ['/nova-senha'],
    ['/convite/abc123'],
  ])(
    'com a sessão confirmada, %s leva a Início e a entrada não aparece',
    async (endereco) => {
      guardado.set('cm.token', 'cma_guardado')
      const api = apiFalsa(rotas())
      await abrirPeloEndereco(api, endereco)
      expect(await screen.findByText('Olá, Ana Diretora.')).toBeOnTheScreen()
      expect(screen).toHavePathname('/')
      expect(screen.queryByLabelText('Nome de usuário ou e-mail')).toBeNull()
      expect(screen.queryByRole('header', { name: 'Abrir um link' })).toBeNull()
      expect(algumPedidoCom(api, 'abc123')).toBe(false)
    },
  )

  it('com a sessão confirmada, as telas do fluxo não são alcançáveis por navegação', async () => {
    guardado.set('cm.token', 'cma_guardado')
    await abrirPeloEndereco(apiFalsa(rotas()), '/')
    await screen.findByText('Olá, Ana Diretora.')
    for (const caminho of ['/abrir-link', '/cadastro', '/entrar'] as const) {
      await act(async () => router.navigate(caminho))
      expect(screen.queryByRole('header', { name: 'Abrir um link' })).toBeNull()
      expect(screen.queryByRole('header', { name: 'Cadastro' })).toBeNull()
      expect(screen.queryByLabelText('Nome de usuário ou e-mail')).toBeNull()
    }
    expect(screen.getByText('Olá, Ana Diretora.')).toBeOnTheScreen()
  })
})
