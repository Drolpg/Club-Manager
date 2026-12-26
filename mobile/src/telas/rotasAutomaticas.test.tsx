import { screen, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'

import { apiFalsa, json, sessaoAtual } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
// O roteador lê as opções da configuração embutida no build: aqui, a do app, passada pelo plugin de verdade.
jest.mock('expo-constants', () => {
  const real = jest.requireActual('expo-constants')
  const config = jest.requireActual('../../app.config').default()
  const plugin = config.plugins.find((item: unknown) => [item].flat()[0] === 'expo-router')
  const modulo = jest.requireActual('expo-router/app.plugin.js')
  const expoConfig = (modulo.default ?? modulo)(config, [plugin].flat()[1])
  return { ...real, __esModule: true, default: { ...real.default, expoConfig } }
})

beforeEach(limparArmazenamento)

afterEach(() => {
  jest.restoreAllMocks()
})

// `/nao-existe` é a referência: o endereço que o roteador criaria sozinho tem de cair no mesmo lugar.
describe.each(['/nao-existe', '/_sitemap'])('endereço sem tela no app: %s', (endereco) => {
  async function abrir() {
    const api = apiFalsa({
      'GET /api/v1/marca/': marcaDoClube(),
      'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
      'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    })
    jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => api.fetch(entrada as Request))
    await renderRouter('./src/app', { initialUrl: endereco })
  }

  it('fora da sessão, leva à entrada', async () => {
    await abrir()
    await waitFor(() => expect(screen).toHavePathname('/entrar'))
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
  })

  it('com a sessão confirmada, leva a Início', async () => {
    guardado.set('cm.token', 'cma_guardado')
    await abrir()
    expect(await screen.findByText('Olá, Ana Diretora.')).toBeOnTheScreen()
    expect(screen).toHavePathname('/')
  })
})
