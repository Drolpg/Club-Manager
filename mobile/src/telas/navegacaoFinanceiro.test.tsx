import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { focusManager } from '@tanstack/react-query'
import { StyleSheet } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  paginaDeCobrancas,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ACOES = 'GET /api/v1/financeiro/acoes/'
const TODAS_AS_VISOES = ['ver_cobrancas', 'ver_entradas', 'ver_recorrencias', 'ver_suspensoes']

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
      'GET /api/v1/financeiro/categorias/': () => json(200, [CATEGORIA_MENSALIDADE]),
      'GET /api/v1/financeiro/cobrancas/': paginaDeCobrancas([]),
      ...rotasDeEntradas(),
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

describe('navegação da aba Financeiro (RF-164, ADR-026)', () => {
  it('mostra as cinco opções na ordem quando a API devolve todas as visões', async () => {
    await abrirFinanceiro(criarApi(TODAS_AS_VISOES))

    await screen.findByRole('tab', { name: 'Suspensões' })
    expect(rotulosDasOpcoes()).toEqual([
      'Minhas cobranças',
      'Cobranças',
      'Entradas',
      'Recorrências',
      'Suspensões',
    ])
    expect(screen.getByTestId('financeiro-opcao-minhas')).toBeOnTheScreen()
    expect(screen.getByTestId('financeiro-opcao-gestao')).toBeOnTheScreen()
    expect(screen.getByTestId('financeiro-opcao-entradas')).toBeOnTheScreen()
    expect(screen.getByTestId('financeiro-opcao-recorrencias')).toBeOnTheScreen()
    expect(screen.getByTestId('financeiro-opcao-suspensoes')).toBeOnTheScreen()
    expect(screen.getByTestId('financeiro-opcao-minhas').props.accessibilityState).toEqual({
      selected: true,
    })
  })

  it.each([
    ['ver_entradas', 'Entradas'],
    ['ver_recorrencias', 'Recorrências'],
    ['ver_suspensoes', 'Suspensões'],
  ])('com só %s mostra Minhas cobranças e %s', async (acao, rotulo) => {
    await abrirFinanceiro(criarApi([acao]))

    await screen.findByRole('tab', { name: rotulo })
    expect(rotulosDasOpcoes()).toEqual(['Minhas cobranças', rotulo])
  })

  it('esconde as áreas de gestão de quem não recebe nenhuma visão', async () => {
    await abrirFinanceiro(criarApi(['registrar_entrada', 'criar_recorrencia', 'criar_suspensao']))

    expect(await screen.findByText('Nenhuma cobrança encontrada.')).toBeOnTheScreen()
    expect(rotulosDasOpcoes()).toEqual(['Minhas cobranças'])
  })

  it('volta para Minhas cobranças quando a área ativa some das ações reconsultadas', async () => {
    const falsa = criarApi(TODAS_AS_VISOES)
    await abrirFinanceiro(falsa)

    const recorrencias = await screen.findByRole('tab', { name: 'Recorrências' })
    await fireEvent.press(recorrencias)
    expect(screen.getByTestId('financeiro-opcao-recorrencias').props.accessibilityState).toEqual({
      selected: true,
    })

    falsa.rotas[ACOES] = () => json(200, { acoes: ['ver_cobrancas'] })
    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })

    await waitFor(() => expect(screen.queryByRole('tab', { name: 'Recorrências' })).toBeNull())
    expect(screen.getByTestId('financeiro-opcao-minhas').props.accessibilityState).toEqual({
      selected: true,
    })
    expect(await screen.findByText('Nenhuma cobrança encontrada.')).toBeOnTheScreen()
  })

  it('com 403 em Entradas, mostra o erro, reconsulta as ações e volta a Minhas cobranças', async () => {
    const falsa = criarApi(TODAS_AS_VISOES, {
      'GET /api/v1/financeiro/entradas/': erroDaApi(403, 'PERMISSION_DENIED'),
    })
    await abrirFinanceiro(falsa)
    const consultasAcoes = () => falsa.pedidos.filter((p) => p.rota === ACOES).length
    const antes = consultasAcoes()

    let liberar: () => void = () => undefined
    falsa.rotas[ACOES] = () =>
      new Promise((resolver) => (liberar = () => resolver(json(200, { acoes: ['ver_cobrancas'] }))))

    await fireEvent.press(await screen.findByRole('tab', { name: 'Entradas' }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(consultasAcoes()).toBeGreaterThan(antes))

    await act(async () => liberar())
    await waitFor(() => expect(screen.queryByRole('tab', { name: 'Entradas' })).toBeNull())
    expect(screen.getByTestId('financeiro-opcao-minhas').props.accessibilityState).toEqual({
      selected: true,
    })
  })

  it(
    'rola a barra de opções horizontalmente em linha única, com alvos de ao menos 48 (RF-171, RNF-21)',
    async () => {
    await abrirFinanceiro(criarApi(TODAS_AS_VISOES))
    await screen.findByRole('tab', { name: 'Suspensões' })

    const barra = screen.getByTestId('financeiro-opcoes')
    expect(barra.props.accessibilityRole).toBe('tablist')
    expect(barra.props.horizontal).toBe(true)
    const estiloDoConteudo = StyleSheet.flatten(barra.props.contentContainerStyle)
    expect(estiloDoConteudo.flexDirection).toBe('row')
    expect(estiloDoConteudo.flexWrap).toBeUndefined()

    for (const valor of ['minhas', 'gestao', 'entradas', 'recorrencias', 'suspensoes']) {
      const opcao = screen.getByTestId(`financeiro-opcao-${valor}`)
      const estilo = StyleSheet.flatten(opcao.props.style)
      expect(estilo.minHeight).toBeGreaterThanOrEqual(48)
      expect(estilo.minWidth).toBeGreaterThanOrEqual(44)
      expect(estilo.width).toBeUndefined()
      expect(opcao.props.accessibilityRole).toBe('tab')
    }
  })
})
