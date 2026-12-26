import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { erroDaApi, json, semConteudo } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirMais,
  aparelho,
  apiDaAdministracao,
  idDoAparelho,
  listaDeAparelhos,
  quantos,
  rotaDasSessoes,
  rotaDeEncerrarSessao,
  rotaDeEncerrarTodas,
  SAIR_DO_APP,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

const SESSOES = rotaDasSessoes()
const TODAS = rotaDeEncerrarTodas()
const SESSAO_TERMINOU = 'Sua sessão terminou. Entre de novo.'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const espiarAlerta = () => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
type Alerta = ReturnType<typeof espiarAlerta>

const confirmarNoDialogo = (alerta: Alerta) =>
  act(async () => alerta.mock.calls.at(-1)?.[2]?.[1]?.onPress?.())

async function abrir(extras: Parameters<typeof apiDaAdministracao>[1] = {}) {
  const api = apiDaAdministracao([], {
    [SESSOES]: listaDeAparelhos(aparelho(1, { atual: true }), aparelho(2)),
    ...extras,
  })
  await abrirMais(api)
  expect(quantos(api, SESSOES)).toBe(0)
  await fireEvent.press(screen.getByRole('button', { name: 'Meus aparelhos' }))
  await screen.findByRole('header', { name: 'Meus aparelhos' })
  return api
}

describe('meus aparelhos (RF-151)', () => {
  it('quem não administra nada abre a lista, com "Este aparelho" só na atual', async () => {
    await abrir()
    expect(await screen.findByText('Aparelho 1 · Android')).toBeOnTheScreen()
    expect(screen.getByText('Aparelho 2 · Android')).toBeOnTheScreen()
    expect(screen.getAllByText('Este aparelho')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Sair de todos os aparelhos' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Encerrar todas' })).toBeNull()
  })

  it('encerrar outro aparelho mantém a sessão', async () => {
    const alerta = espiarAlerta()
    const rota = rotaDeEncerrarSessao(idDoAparelho(2))
    const api = await abrir({ [rota]: semConteudo })
    await screen.findByText('Aparelho 2 · Android')

    await fireEvent.press(screen.getByTestId(`aparelho-encerrar-${idDoAparelho(2)}`))
    expect(alerta.mock.calls[0]?.[1]).toBe('O aparelho precisará entrar de novo.')
    api.rotas[SESSOES] = listaDeAparelhos(aparelho(1, { atual: true }))
    await confirmarNoDialogo(alerta)

    await waitFor(() => expect(screen.queryByText('Aparelho 2 · Android')).toBeNull())
    expect(quantos(api, rota)).toBe(1)
    expect(guardado.get('cm.token')).toBe('cma_guardado')
  })

  it('encerrar o atual volta à entrada e apaga o token', async () => {
    const alerta = espiarAlerta()
    const api = await abrir({ [SAIR_DO_APP]: semConteudo })
    await screen.findByText('Aparelho 1 · Android')

    await fireEvent.press(screen.getByTestId(`aparelho-encerrar-${idDoAparelho(1)}`))
    await confirmarNoDialogo(alerta)

    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(quantos(api, SAIR_DO_APP)).toBe(1)
    expect(guardado.has('cm.token')).toBe(false)
    expect(screen.queryByText(SESSAO_TERMINOU)).toBeNull()
  })

  it('"Sair de todos os aparelhos" faz o pedido e limpa o aparelho, sem outro pedido', async () => {
    const alerta = espiarAlerta()
    const api = await abrir({ [TODAS]: () => json(200, { encerradas: 2 }) })
    await screen.findByText('Aparelho 1 · Android')

    await fireEvent.press(screen.getByRole('button', { name: 'Sair de todos os aparelhos' }))
    const [titulo, mensagem, botoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Sair de todos os aparelhos')
    expect(mensagem).toBe('Você precisará entrar de novo neste aparelho.')
    await act(async () => botoes?.[0]?.onPress?.())
    expect(quantos(api, TODAS)).toBe(0)
    await confirmarNoDialogo(alerta)

    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(quantos(api, TODAS)).toBe(1)
    expect(quantos(api, SAIR_DO_APP)).toBe(0)
    const depois = api.pedidos.slice(api.pedidos.findIndex((pedido) => pedido.rota === TODAS) + 1)
    expect(depois.filter((pedido) => pedido.autorizacao !== null)).toEqual([])
    expect(guardado.has('cm.token')).toBe(false)
    expect(guardado.has('cm.encerramento')).toBe(false)
    expect(screen.queryByText(SESSAO_TERMINOU)).toBeNull()
  })

  it('se o pedido falhar, nada é apagado e a pessoa continua dentro', async () => {
    const alerta = espiarAlerta()
    await abrir({ [TODAS]: erroDaApi(500, 'FALHA_DE_TESTE', 'Falhou no servidor.') })
    await screen.findByText('Aparelho 1 · Android')
    await fireEvent.press(screen.getByRole('button', { name: 'Sair de todos os aparelhos' }))
    await confirmarNoDialogo(alerta)

    expect(await screen.findByText('Falhou no servidor.')).toBeOnTheScreen()
    expect(guardado.get('cm.token')).toBe('cma_guardado')
    expect(screen.getByRole('header', { name: 'Meus aparelhos' })).toBeOnTheScreen()
  })
})
