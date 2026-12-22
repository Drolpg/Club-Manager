import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { focusManager } from '@tanstack/react-query'
import { StyleSheet } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, paginaDeCobrancas, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { rotasDeSaidas } from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ACOES = 'GET /api/v1/financeiro/acoes/'
const VISOES_DO_A5 = ['ver_cobrancas', 'ver_entradas', 'ver_recorrencias', 'ver_suspensoes']
const TODAS_AS_VISOES = [...VISOES_DO_A5, 'ver_saidas', 'ver_lancamentos']

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
  focusManager.setFocused(undefined)
})

function criarApi(acoes: string[], extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      [ACOES]: () => json(200, { acoes }),
      'GET /api/v1/financeiro/cobrancas/': paginaDeCobrancas([]),
      ...rotasDeEntradas(),
      ...rotasDeSaidas(),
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

function rotulosDasOpcoes(): string[] {
  return screen
    .getAllByRole('tab')
    .filter((aba) => String(aba.props.testID ?? '').startsWith('financeiro-opcao-'))
    .map((aba) => String(aba.props.accessibilityLabel))
}

describe('saídas e lançamentos na aba Financeiro (RF-165, RF-168, ADR-026)', () => {
  it('põe Saídas e Lançamentos depois das opções do A5 quando a API devolve as duas visões', async () => {
    await abrirFinanceiro(criarApi(TODAS_AS_VISOES))

    await screen.findByRole('tab', { name: 'Lançamentos' })
    expect(rotulosDasOpcoes()).toEqual([
      'Minhas cobranças',
      'Cobranças',
      'Entradas',
      'Recorrências',
      'Suspensões',
      'Saídas',
      'Lançamentos',
    ])
    expect(screen.getByTestId('financeiro-opcao-saidas').props.accessibilityRole).toBe('tab')
    expect(screen.getByTestId('financeiro-opcao-lancamentos').props.accessibilityRole).toBe('tab')
  })

  it.each([
    ['ver_saidas', 'Saídas'],
    ['ver_lancamentos', 'Lançamentos'],
  ])('com só %s mostra Minhas cobranças e %s', async (acao, rotulo) => {
    await abrirFinanceiro(criarApi([acao]))

    await screen.findByRole('tab', { name: rotulo })
    expect(rotulosDasOpcoes()).toEqual(['Minhas cobranças', rotulo])
  })

  it('sem as visões novas, a barra fica com as opções do A5', async () => {
    await abrirFinanceiro(criarApi(VISOES_DO_A5))

    await screen.findByRole('tab', { name: 'Suspensões' })
    expect(screen.queryByRole('tab', { name: 'Saídas' })).toBeNull()
    expect(screen.queryByRole('tab', { name: 'Lançamentos' })).toBeNull()
  })

  it('abre a área de Saídas e a de Lançamentos com o estado vazio da API', async () => {
    const falsa = criarApi(TODAS_AS_VISOES)
    await abrirFinanceiro(falsa)

    await fireEvent.press(await screen.findByRole('tab', { name: 'Saídas' }))
    expect(await screen.findByText('Nenhuma saída encontrada.')).toBeOnTheScreen()
    expect(falsa.pedidos.some((p) => p.rota === 'GET /api/v1/financeiro/saidas/')).toBe(true)

    await fireEvent.press(screen.getByRole('tab', { name: 'Lançamentos' }))
    expect(await screen.findByText('Nenhum lançamento com esses filtros.')).toBeOnTheScreen()
    expect(falsa.pedidos.some((p) => p.rota === 'GET /api/v1/financeiro/lancamentos/')).toBe(true)
  })

  it.each([
    ['Saídas', 'GET /api/v1/financeiro/saidas/'],
    ['Lançamentos', 'GET /api/v1/financeiro/lancamentos/'],
  ])('com 403 em %s, mostra o erro, reconsulta as ações e volta a Minhas cobranças', async (rotulo, rota) => {
    const falsa = criarApi(TODAS_AS_VISOES, { [rota]: erroDaApi(403, 'PERMISSION_DENIED') })
    await abrirFinanceiro(falsa)
    const consultasAcoes = () => falsa.pedidos.filter((p) => p.rota === ACOES).length
    const antes = consultasAcoes()

    let liberar: () => void = () => undefined
    falsa.rotas[ACOES] = () =>
      new Promise((resolver) => (liberar = () => resolver(json(200, { acoes: VISOES_DO_A5 }))))

    await fireEvent.press(await screen.findByRole('tab', { name: rotulo }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(consultasAcoes()).toBeGreaterThan(antes))

    await act(async () => liberar())
    await waitFor(() => expect(screen.queryByRole('tab', { name: rotulo })).toBeNull())
    expect(screen.getByTestId('financeiro-opcao-minhas').props.accessibilityState).toEqual({
      selected: true,
    })
  })

  it('volta para Minhas cobranças quando Saídas some das ações reconsultadas', async () => {
    const falsa = criarApi(TODAS_AS_VISOES)
    await abrirFinanceiro(falsa)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Saídas' }))

    falsa.rotas[ACOES] = () => json(200, { acoes: VISOES_DO_A5 })
    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })

    await waitFor(() => expect(screen.queryByRole('tab', { name: 'Saídas' })).toBeNull())
    expect(screen.getByTestId('financeiro-opcao-minhas').props.accessibilityState).toEqual({
      selected: true,
    })
  })

  it('rola a barra com as sete opções em linha única, sem largura fixa e alvos >= 48 (RNF-21)', async () => {
    await abrirFinanceiro(criarApi(TODAS_AS_VISOES))
    await screen.findByRole('tab', { name: 'Lançamentos' })

    const barra = screen.getByTestId('financeiro-opcoes')
    expect(barra.props.horizontal).toBe(true)
    expect(StyleSheet.flatten(barra.props.contentContainerStyle).flexWrap).toBeUndefined()
    for (const valor of ['saidas', 'lancamentos']) {
      const estilo = StyleSheet.flatten(screen.getByTestId(`financeiro-opcao-${valor}`).props.style)
      expect(estilo.minHeight).toBeGreaterThanOrEqual(48)
      expect(estilo.minWidth).toBeGreaterThanOrEqual(44)
      expect(estilo.width).toBeUndefined()
    }
  })
})
