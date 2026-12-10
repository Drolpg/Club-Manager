import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { focusManager } from '@tanstack/react-query'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  paginaDeCobrancas,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ACOES = 'GET /api/v1/financeiro/acoes/'
const COBRANCAS = 'GET /api/v1/financeiro/cobrancas/'
const CATEGORIAS = 'GET /api/v1/financeiro/categorias/'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
  focusManager.setFocused(undefined)
})

function criarApi(extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      [CATEGORIAS]: () => json(200, [CATEGORIA_MENSALIDADE]),
      [COBRANCAS]: paginaDeCobrancas([]),
      ...extras,
    }),
  )
}

async function abrirFinanceiro(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await screen.findByRole('header', { name: 'Financeiro' })
}

describe('aba Financeiro e ações gerais', () => {
  it('aparece para usuário ativo sem cargo abrindo em Minhas cobranças e sem a opção Cobranças', async () => {
    const falsa = criarApi({ [ACOES]: () => json(200, { acoes: [] }) })
    await abrirFinanceiro(falsa)

    expect(screen.getByRole('tab', { name: 'Minhas cobranças' })).toBeOnTheScreen()
    expect(screen.queryByRole('tab', { name: 'Cobranças' })).toBeNull()
    expect(await screen.findByText('Nenhuma cobrança encontrada.')).toBeOnTheScreen()
  })

  it(
    'mostra Cobranças com ver_cobrancas e esconde botões de criar sem as ações correspondentes',
    async () => {
    const falsa = criarApi({ [ACOES]: () => json(200, { acoes: ['ver_cobrancas'] }) })
    await abrirFinanceiro(falsa)

    const abaGestao = await screen.findByRole('tab', { name: 'Cobranças' })
    await fireEvent.press(abaGestao)
    expect(await screen.findByText('Nenhuma cobrança encontrada.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Nova cobrança' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cobrança em lote' })).toBeNull()
  })

  it('mostra Nova cobrança e Cobrança em lote apenas quando a API devolve as ações', async () => {
    const falsa = criarApi({
      [ACOES]: () => json(200, { acoes: ['ver_cobrancas', 'criar_cobranca', 'criar_cobrancas_em_lote'] }),
    })
    await abrirFinanceiro(falsa)

    await fireEvent.press(await screen.findByRole('tab', { name: 'Cobranças' }))
    expect(await screen.findByRole('button', { name: 'Nova cobrança' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Cobrança em lote' })).toBeOnTheScreen()
  })

  it('reconsulta as ações gerais na volta da rede e na volta ao primeiro plano', async () => {
    const falsa = criarApi({ [ACOES]: () => json(200, { acoes: [] }) })
    await abrirFinanceiro(falsa)
    expect(screen.queryByRole('tab', { name: 'Cobranças' })).toBeNull()

    falsa.rotas[ACOES] = () => json(200, { acoes: ['ver_cobrancas'] })
    await act(async () => definirRede(false))
    await act(async () => definirRede(true))
    expect(await screen.findByRole('tab', { name: 'Cobranças' })).toBeOnTheScreen()

    falsa.rotas[ACOES] = () => json(200, { acoes: [] })
    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    await waitFor(() => expect(screen.queryByRole('tab', { name: 'Cobranças' })).toBeNull())
  })

  it(
    'ao receber 403 em Cobranças, reconsulta ações gerais, exibe erro e volta para Minhas cobranças',
    async () => {
    const falsa = criarApi({
      [ACOES]: () => json(200, { acoes: ['ver_cobrancas'] }),
      [COBRANCAS]: erroDaApi(403, 'PERMISSION_DENIED'),
    })
    await abrirFinanceiro(falsa)
    const consultasAcoes = () => falsa.pedidos.filter((p) => p.rota === ACOES).length
    const antes = consultasAcoes()

    let liberar: () => void = () => undefined
    falsa.rotas[ACOES] = () => new Promise((resolver) => (liberar = () => resolver(json(200, { acoes: [] }))))

    await fireEvent.press(await screen.findByRole('tab', { name: 'Cobranças' }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(consultasAcoes()).toBeGreaterThan(antes))

    await act(async () => liberar())
    await waitFor(() => expect(screen.queryByRole('tab', { name: 'Cobranças' })).toBeNull())
    expect(screen.getByRole('tab', { name: 'Minhas cobranças' }).props.accessibilityState).toEqual({
      selected: true,
    })
  })
})
