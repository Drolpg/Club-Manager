import * as Notifications from 'expo-notifications'

import {
  aoChegarComAppAberto,
  aoTocar,
  aoTrocarToken,
  criarCanais,
  esquecerToken,
  esquecerUltimoToque,
  estadoDaPermissao,
  idDaNotificacao,
  naoMostrarComAppAberto,
  obterToken,
  pedirPermissao,
  pushDisponivel,
  retirarDaBandeja,
  ultimoToque,
} from './sistema'

const extra: { pushDisponivel?: boolean } = {}

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra } } }))
jest.mock('expo-notifications', () => ({
  AndroidImportance: { NONE: 2, LOW: 4, DEFAULT: 5, HIGH: 6 },
  setNotificationChannelAsync: jest.fn(async () => null),
  getNotificationChannelAsync: jest.fn(async () => null),
  deleteNotificationChannelAsync: jest.fn(async () => undefined),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getDevicePushTokenAsync: jest.fn(),
  unregisterForNotificationsAsync: jest.fn(async () => undefined),
  addPushTokenListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  clearLastNotificationResponseAsync: jest.fn(async () => undefined),
  setNotificationHandler: jest.fn(),
  dismissAllNotificationsAsync: jest.fn(async () => undefined),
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

  it('cria os dois canais com o nome e o destaque de cada um; só o que pede ação vibra', async () => {
    await criarCanais()
    expect(biblioteca.setNotificationChannelAsync?.mock.calls).toEqual([
      ['pedem_acao_com_vibracao', { name: 'Pedem sua ação', importance: 6, enableVibrate: true }],
      ['informativos', { name: 'Informativos', importance: 5 }],
    ])
  })

  it('em quem já tinha o app, só apaga o canal sem vibração depois de criar o que vibra', async () => {
    biblioteca.getNotificationChannelAsync?.mockResolvedValueOnce({ importance: 6, enableVibrate: false })
    await criarCanais()
    expect(biblioteca.getNotificationChannelAsync).toHaveBeenCalledWith('pedem_acao')
    expect(biblioteca.setNotificationChannelAsync).toHaveBeenCalledWith(
      'pedem_acao_com_vibracao',
      expect.objectContaining({ importance: 6, enableVibrate: true }),
    )
    expect(biblioteca.deleteNotificationChannelAsync?.mock.calls).toEqual([['pedem_acao']])
    const criado = biblioteca.setNotificationChannelAsync?.mock.invocationCallOrder[0] ?? Infinity
    const apagado = biblioteca.deleteNotificationChannelAsync?.mock.invocationCallOrder[0] ?? -Infinity
    expect(criado).toBeLessThan(apagado)
  })

  it('o canal que vibra nasce com o destaque que a pessoa tinha escolhido no antigo', async () => {
    biblioteca.getNotificationChannelAsync?.mockResolvedValueOnce({ importance: 4, enableVibrate: false })
    await criarCanais()
    expect(biblioteca.setNotificationChannelAsync).toHaveBeenCalledWith(
      'pedem_acao_com_vibracao',
      expect.objectContaining({ importance: 4 }),
    )
  })

  it.each([
    ['desligou o canal antigo', { importance: 2, enableVibrate: false }],
    ['já tinha ligado a vibração nele', { importance: 6, enableVibrate: true }],
  ])('se a pessoa %s, ele fica como está e nenhum outro o substitui', async (_, antigo) => {
    biblioteca.getNotificationChannelAsync?.mockResolvedValueOnce(antigo)
    await criarCanais()
    expect(biblioteca.setNotificationChannelAsync?.mock.calls.map(([id]) => id)).toEqual(['informativos'])
    expect(biblioteca.deleteNotificationChannelAsync).not.toHaveBeenCalled()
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

  it.each([
    [{ granted: true, canAskAgain: false }, 'concedida'],
    [{ granted: false, canAskAgain: true }, 'pode_pedir'],
    [{ granted: false, canAskAgain: false }, 'bloqueada'],
  ])('lê a permissão do sistema (%o) como %s', async (resposta, estado) => {
    biblioteca.getPermissionsAsync?.mockResolvedValueOnce(resposta)
    expect(await estadoDaPermissao()).toBe(estado)
  })

  it('avisa o toque só com o ID da notificação, e ignora toque sem ID válido', () => {
    const tocado = jest.fn()
    const parar = aoTocar(tocado)
    const ouvinte = biblioteca.addNotificationResponseReceivedListener?.mock.calls[0]?.[0]
    ouvinte(resposta({ notificacao_id: UUID }))
    ouvinte(resposta({ notificacao_id: 'outra-coisa' }))
    expect(tocado).toHaveBeenCalledTimes(1)
    expect(tocado).toHaveBeenCalledWith(UUID)
    parar()
    const inscricao = biblioteca.addNotificationResponseReceivedListener?.mock.results[0]?.value
    expect(inscricao.remove).toHaveBeenCalled()
  })

  it('lê e esquece o último toque, o que abriu o app fechado', async () => {
    biblioteca.getLastNotificationResponseAsync?.mockResolvedValueOnce(resposta({ notificacao_id: UUID }))
    expect(await ultimoToque()).toBe(UUID)
    expect(await ultimoToque()).toBeNull()
    await esquecerUltimoToque()
    expect(biblioteca.clearLastNotificationResponseAsync).toHaveBeenCalled()
  })

  it('avisa a troca de token só com um token nativo do Android, sem pedir o token de novo', () => {
    const trocado = jest.fn()
    aoTrocarToken(trocado)
    const ouvinte = biblioteca.addPushTokenListener?.mock.calls[0]?.[0]
    ouvinte({ type: 'android', data: 'token-novo' })
    ouvinte({ type: 'ios', data: 'outro' })
    expect(trocado).toHaveBeenCalledTimes(1)
    expect(trocado).toHaveBeenCalledWith('token-novo')
    expect(biblioteca.getDevicePushTokenAsync).not.toHaveBeenCalled()
  })

  it('avisa a chegada de um push com o app aberto', () => {
    const chegou = jest.fn()
    aoChegarComAppAberto(chegou)
    biblioteca.addNotificationReceivedListener?.mock.calls[0]?.[0]({})
    expect(chegou).toHaveBeenCalledTimes(1)
  })

  it('com o app aberto, o push não vira aviso do sistema, nem som, nem selo', async () => {
    naoMostrarComAppAberto()
    const tratador = biblioteca.setNotificationHandler?.mock.calls[0]?.[0]
    expect(await tratador.handleNotification({})).toEqual({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    })
  })

  it('retira da bandeja os avisos do app', async () => {
    await retirarDaBandeja()
    expect(biblioteca.dismissAllNotificationsAsync).toHaveBeenCalledTimes(1)
  })

  it('sem o push no build, nada toca a biblioteca', async () => {
    extra.pushDisponivel = false
    await criarCanais()
    expect(await pedirPermissao()).toBe('recusada')
    expect(await obterToken()).toBeNull()
    expect(await estadoDaPermissao()).toBe('bloqueada')
    expect(await ultimoToque()).toBeNull()
    await esquecerToken()
    await esquecerUltimoToque()
    await retirarDaBandeja()
    naoMostrarComAppAberto()
    aoTocar(jest.fn())()
    aoTrocarToken(jest.fn())()
    aoChegarComAppAberto(jest.fn())()
    for (const funcao of Object.values(biblioteca)) {
      if (jest.isMockFunction(funcao)) expect(funcao).not.toHaveBeenCalled()
    }
  })
})
