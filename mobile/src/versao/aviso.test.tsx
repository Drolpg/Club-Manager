// O aviso de versão nova: quem decide é a API, e o endereço aberto é o do build (RF-201, RF-202, RN-055, RNF-31).
import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { armazenamentoSeguroFalso, guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPainel, painelCompleto } from '@/test/painelFalso'

const ROTA = 'GET /api/v1/aplicativo/versao-atual/'
const TITULO = 'Há uma versão nova do aplicativo'

const mockExpoConfig: { version: string; android?: { versionCode?: number } } = { version: '1.2.0' }

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return mockExpoConfig
    },
  },
}))

const abrir = jest.fn<Promise<boolean>, [string]>()

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  mockExpoConfig.android = { versionCode: 3 }
  abrir.mockReset().mockResolvedValue(true)
  Object.assign(jest.requireMock('expo-linking'), { openURL: (url: string) => abrir(url) })
})

afterEach(() => {
  jest.restoreAllMocks()
})

const oferecida = (codigo: number, versao: string, atualizar = true) => () =>
  json(200, {
    versao: {
      id: '0190a0b0-0000-7000-8000-0000000000f1',
      versao,
      codigo,
      novidades: 'Melhorias.',
      tamanho: 35_000_000,
      publicada_em: '2027-01-10T12:00:00Z',
      arquivo_url: 'https://malicioso.exemplo/app.apk',
    },
    atualizar,
  })

async function abrirInicio(resposta?: Responder) {
  const consultas: string[] = []
  const api = apiDoPainel(painelCompleto(), resposta ? { [ROTA]: resposta } : {})
  const original = api.rotas[ROTA]
  if (original) {
    api.rotas[ROTA] = (pedido) => {
      consultas.push(new URL(pedido.url).search)
      return original(pedido)
    }
  }
  await abrirApp(api)
  expect(await screen.findByRole('header', { name: 'Dezembro de 2026' })).toBeOnTheScreen()
  return { api, consultas }
}

const abrirMais = async () => {
  await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
  await screen.findByText('Sobre')
}

describe('aviso de versão nova', () => {
  it('aparece no Início e em "Mais" quando a API diz que há o que atualizar', async () => {
    const { consultas } = await abrirInicio(oferecida(4, '1.3.0'))

    expect(await screen.findByRole('header', { name: TITULO })).toBeOnTheScreen()
    expect(
      screen.getByText('A versão 1.3.0 está no site. O navegador vai abrir, e talvez seja preciso entrar.'),
    ).toBeOnTheScreen()
    await abrirMais()
    expect(screen.getByText('Versão 1.2.0. Há uma versão nova: 1.3.0.')).toBeOnTheScreen()
    expect(consultas).toEqual(['?codigo=3'])
  })

  it('abre a página do site no endereço do build, e nunca um que veio na resposta', async () => {
    await abrirInicio(oferecida(4, '1.3.0'))

    await fireEvent.press(await screen.findByRole('button', { name: 'Ver a versão nova' }))
    await waitFor(() => expect(abrir).toHaveBeenCalledTimes(1))
    await abrirMais()
    await fireEvent.press(screen.getByTestId('mais-versao-nova'))
    await waitFor(() => expect(abrir).toHaveBeenCalledTimes(2))

    expect(abrir.mock.calls).toEqual([
      ['http://localhost:8000/aplicativo'],
      ['http://localhost:8000/aplicativo'],
    ])
  })

  it('"Depois" tira o aviso do Início e deixa a linha de "Mais"', async () => {
    await abrirInicio(oferecida(4, '1.3.0'))

    await fireEvent.press(await screen.findByRole('button', { name: 'Depois' }))

    await waitFor(() => expect(screen.queryByText(TITULO)).toBeNull())
    // Só o número do código: nada da pessoa nem da API.
    await waitFor(() => expect(guardado.get('cm.versaoAdiada')).toBe('4'))
    await abrirMais()
    expect(screen.getByText('Versão 1.2.0. Há uma versão nova: 1.3.0.')).toBeOnTheScreen()
  })

  it('adiado numa abertura anterior, só volta com uma versão mais nova', async () => {
    guardado.set('cm.versaoAdiada', '4')
    const { consultas } = await abrirInicio(oferecida(4, '1.3.0'))
    await waitFor(() => expect(consultas).toHaveLength(1))
    await abrirMais()
    expect(await screen.findByText(/Há uma versão nova: 1\.3\.0/)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('tab', { name: 'Início' }))
    expect(screen.queryByText(TITULO)).toBeNull()
  })

  it.each(['4', 'estragado'])('com %j guardado, a versão seguinte volta a avisar', async (valor) => {
    guardado.set('cm.versaoAdiada', valor)
    await abrirInicio(oferecida(5, '1.4.0'))
    expect(await screen.findByRole('header', { name: TITULO })).toBeOnTheScreen()
  })

  it('se o aparelho não guardar o adiamento, o aviso sai mesmo assim', async () => {
    await abrirInicio(oferecida(4, '1.3.0'))
    const botao = await screen.findByRole('button', { name: 'Depois' })
    armazenamentoSeguroFalso.setItemAsync.mockRejectedValueOnce(new Error('sem Keystore'))
    await fireEvent.press(botao)
    await waitFor(() => expect(screen.queryByText(TITULO)).toBeNull())
  })

  it.each<[string, Responder | undefined]>([
    ['na versão atual', oferecida(3, '1.2.0', false)],
    ['sem versão publicada', () => json(200, { versao: null, atualizar: false })],
    ['numa API que ainda não tem a rota', erroDaApi(404, 'NOT_FOUND')],
    ['com a API em erro', erroDaApi(500, 'INTERNAL_ERROR')],
    ['sem rede', undefined],
    ['com uma resposta estranha', () => json(200, {})],
  ])('%s, nada aparece', async (_, resposta) => {
    const { api } = await abrirInicio(resposta)
    await waitFor(() => expect(api.pedidos.some((pedido) => pedido.rota === ROTA)).toBe(true))
    await abrirMais()

    expect(screen.queryByText(TITULO)).toBeNull()
    expect(screen.getByText('Versão 1.2.0')).toBeOnTheScreen()
    expect(screen.queryByText('mensagem da API')).toBeNull()
  })

  it('sem o código no build, não pergunta nem avisa', async () => {
    delete mockExpoConfig.android
    const { consultas } = await abrirInicio(oferecida(4, '1.3.0'))
    await abrirMais()
    expect(screen.getByText('Versão 1.2.0')).toBeOnTheScreen()
    expect(consultas).toEqual([])
  })

  it('se o navegador não abrir, diz o que fazer', async () => {
    abrir.mockRejectedValue(new Error('sem navegador'))
    await abrirInicio(oferecida(4, '1.3.0'))
    await fireEvent.press(await screen.findByRole('button', { name: 'Ver a versão nova' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/^Não foi possível abrir o navegador\. Entre no/)
  })
})
