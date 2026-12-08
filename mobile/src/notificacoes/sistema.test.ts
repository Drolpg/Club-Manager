import * as Notifications from 'expo-notifications'

import {
  criarCanais,
  esquecerToken,
  idDaNotificacao,
  obterToken,
  pedirPermissao,
  pushDisponivel,
} from './sistema'

const extra: { pushDisponivel?: boolean } = {}

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra } } }))
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5, HIGH: 6 },
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getDevicePushTokenAsync: jest.fn(),
  unregisterForNotificationsAsync: jest.fn(async () => undefined),
}))

const biblioteca = Notifications as unknown as Record<string, jest.Mock>
const UUID = '0b7a3c52-5d1e-4f3a-9c7e-2a4b6d8e0f12'

function resposta(conteudo: Record<string, unknown>, remota?: Record<string, string>): never {
  return {
    notification: {
      request: {
        content: { data: conteudo },
        trigger: remota ? { type: 'push', remoteMessage: { data: remota } } : { type: 'push' },
      },
    },
  } as never
}

beforeEach(() => {
  extra.pushDisponivel = true
  jest.clearAllMocks()
})

describe('fronteira das notificações do sistema', () => {
  it('o push só está disponível no Android e com o Firebase no build', () => {
    expect(pushDisponivel()).toBe(true)
    extra.pushDisponivel = false
    expect(pushDisponivel()).toBe(false)
  })

  it('cria os dois canais com os IDs do servidor, o nome do catálogo e o destaque de cada um', async () => {
    await criarCanais()
    expect(biblioteca.setNotificationChannelAsync).toHaveBeenCalledWith('pedem_acao', {
      name: 'Pedem sua ação',
      importance: 6,
    })
    expect(biblioteca.setNotificationChannelAsync).toHaveBeenCalledWith('informativos', {
      name: 'Informativos',
      importance: 5,
    })
  })

  it('cria os canais antes de abrir o pedido de permissão', async () => {
    biblioteca.requestPermissionsAsync?.mockResolvedValueOnce({ granted: true, canAskAgain: true })
    expect(await pedirPermissao()).toBe('concedida')
    const canal = biblioteca.setNotificationChannelAsync?.mock.invocationCallOrder[0] ?? Infinity
    const pedido = biblioteca.requestPermissionsAsync?.mock.invocationCallOrder[0] ?? -Infinity
    expect(canal).toBeLessThan(pedido)
    biblioteca.requestPermissionsAsync?.mockResolvedValueOnce({ granted: false, canAskAgain: false })
    expect(await pedirPermissao()).toBe('recusada')
  })

  it('obtém o token nativo do Android e trata qualquer outro resultado ou falha como sem token', async () => {
    biblioteca.getDevicePushTokenAsync?.mockResolvedValueOnce({ type: 'android', data: 'token-do-aparelho' })
    expect(await obterToken()).toBe('token-do-aparelho')
    biblioteca.getDevicePushTokenAsync?.mockResolvedValueOnce({ type: 'ios', data: 'outro' })
    expect(await obterToken()).toBeNull()
    biblioteca.getDevicePushTokenAsync?.mockResolvedValueOnce({ type: 'android', data: 42 })
    expect(await obterToken()).toBeNull()
    biblioteca.getDevicePushTokenAsync?.mockRejectedValueOnce(new Error('sem Google Play'))
    expect(await obterToken()).toBeNull()
  })

  it('esquece o token no aparelho, sem lançar erro quando a biblioteca falha', async () => {
    await esquecerToken()
    expect(biblioteca.unregisterForNotificationsAsync).toHaveBeenCalledTimes(1)
    biblioteca.unregisterForNotificationsAsync?.mockRejectedValueOnce(new Error('sem rede'))
    await expect(esquecerToken()).resolves.toBeUndefined()
  })

  it('lê o ID da notificação dos dados do aviso ou, na falta, da mensagem remota', () => {
    expect(idDaNotificacao(resposta({ notificacao_id: UUID }))).toBe(UUID)
    expect(idDaNotificacao(resposta({}, { notificacao_id: UUID }))).toBe(UUID)
    expect(idDaNotificacao(null)).toBeNull()
  })

  it('ignora um ID que não é UUID e qualquer outro campo dos dados', () => {
    expect(idDaNotificacao(resposta({ notificacao_id: '../caixa' }))).toBeNull()
    expect(idDaNotificacao(resposta({ caminho: '/financeiro', id: UUID }))).toBeNull()
  })

  it('sem o push no build, nada toca a biblioteca', async () => {
    extra.pushDisponivel = false
    await criarCanais()
    expect(await pedirPermissao()).toBe('recusada')
    expect(await obterToken()).toBeNull()
    await esquecerToken()
    expect(biblioteca.setNotificationChannelAsync).not.toHaveBeenCalled()
    expect(biblioteca.requestPermissionsAsync).not.toHaveBeenCalled()
    expect(biblioteca.getDevicePushTokenAsync).not.toHaveBeenCalled()
    expect(biblioteca.unregisterForNotificationsAsync).not.toHaveBeenCalled()
  })
})
