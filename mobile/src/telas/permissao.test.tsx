import { screen, waitFor } from '@testing-library/react-native'
import { Platform } from 'react-native'

import { apiFalsa, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { definirNotificacoes, limparNotificacoes, sistemaFalso } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const versaoOriginal = Platform.Version

function api() {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
  })
}

function androidNaVersao(versao: number) {
  Object.defineProperty(Platform, 'Version', { value: versao, configurable: true })
}

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
})

afterEach(() => {
  Object.defineProperty(Platform, 'Version', { value: versaoOriginal, configurable: true })
  jest.restoreAllMocks()
})

describe('canais e comportamento das notificações ao abrir o app', () => {
  it('no Android 12 ou anterior, cria os dois canais ao abrir, sem pedir a permissão', async () => {
    androidNaVersao(31)
    await abrirApp(api())
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    await waitFor(() => expect(sistemaFalso.criarCanais).toHaveBeenCalledTimes(1))
    expect(sistemaFalso.pedirPermissao).not.toHaveBeenCalled()
  })

  it('no Android 13 ou mais, com a permissão já concedida, cria os canais ao abrir', async () => {
    androidNaVersao(34)
    definirNotificacoes({ permissao: 'concedida' })
    await abrirApp(api())
    await waitFor(() => expect(sistemaFalso.criarCanais).toHaveBeenCalledTimes(1))
    expect(sistemaFalso.pedirPermissao).not.toHaveBeenCalled()
  })

  it('no Android 13 ou mais, sem a permissão, não cria os canais ao abrir nem pede a permissão', async () => {
    androidNaVersao(34)
    await abrirApp(api())
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    await waitFor(() => expect(sistemaFalso.estadoDaPermissao).toHaveBeenCalled())
    expect(sistemaFalso.criarCanais).not.toHaveBeenCalled()
    expect(sistemaFalso.pedirPermissao).not.toHaveBeenCalled()
  })

  it('ao abrir, liga o comportamento de não mostrar aviso do sistema com o app aberto', async () => {
    await abrirApp(api())
    await waitFor(() => expect(sistemaFalso.naoMostrarComAppAberto).toHaveBeenCalledTimes(1))
  })

  it('ao abrir, lê o toque que abriu o app fechado', async () => {
    await abrirApp(api())
    await waitFor(() => expect(sistemaFalso.ultimoToque).toHaveBeenCalledTimes(1))
  })
})
