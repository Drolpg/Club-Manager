import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { act } from 'react'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  ACOES_DE_APROVACOES,
  ACOES_DO_FINANCEIRO,
  apiDoPainel,
  comAcoes,
  painelCompleto,
} from '@/test/painelFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const TODAS_DO_FINANCEIRO = ['ver_lancamentos', 'ver_saidas', 'ver_cobrancas', 'ver_entradas']

function api(validacao?: Record<string, unknown>) {
  const consultas: string[] = []
  const lista = (nome: string) => (pedido: Request) => {
    consultas.push(`${nome}${new URL(pedido.url).search}`)
    return json(200, { itens: [], tem_mais: false })
  }
  const painel = painelCompleto()
  if (validacao) painel.hoje.pendencias_de_validacao = validacao as never
  const falsa = apiDoPainel(painel, {
    [ACOES_DO_FINANCEIRO]: comAcoes(...TODAS_DO_FINANCEIRO),
    [ACOES_DE_APROVACOES]: comAcoes('ver_solicitacoes'),
    'GET /api/v1/financeiro/lancamentos/': lista('lancamentos'),
    'GET /api/v1/financeiro/saidas/': lista('saidas'),
    'GET /api/v1/financeiro/cobrancas/': lista('cobrancas'),
    'GET /api/v1/financeiro/entradas/': lista('entradas'),
    'GET /api/v1/financeiro/entradas/resumo/': () => json(200, { quantidade: 0, total: '0.00' }),
    'GET /api/v1/financeiro/categorias/': () => json(200, []),
    'GET /api/v1/financeiro/caixa/': () => json(500, {}),
    'GET /api/v1/aprovacoes/fila/': () => json(200, []),
    'GET /api/v1/aprovacoes/tipos/': () => json(200, []),
  })
  return { falsa, consultas }
}

const escolhida = (nome: string) => screen.findByRole('tab', { name: nome, selected: true })
const irAoInicio = () => fireEvent.press(screen.getByRole('tab', { name: 'Início' }))
const atalho = (nome: string | RegExp) => screen.findByRole('button', { name: nome })

const PRESTACOES = /^Prestações de contas,/
const INADIMPLENCIA = /^Inadimplência,/

const BOTOES = [
  'Ver os lançamentos do mês',
  '4 na sua fila',
  PRESTACOES,
  INADIMPLENCIA,
] as const

describe('atalhos do painel (RF-168, ADR-026)', () => {
  it('sem os códigos das ações gerais, o número é só texto', async () => {
    await abrirApp(apiDoPainel())

    expect(await screen.findByText('Na sua fila')).toBeOnTheScreen()
    expect(screen.getByText('3 aguardando, 1 em atraso, 2 em conferência')).toBeOnTheScreen()
    expect(screen.getByText('Inadimplência')).toBeOnTheScreen()
    for (const nome of BOTOES) expect(screen.queryByRole('button', { name: nome })).toBeNull()
  })

  it('com os códigos, cada número vira botão', async () => {
    await abrirApp(api().falsa)

    for (const nome of BOTOES) expect(await atalho(nome)).toBeOnTheScreen()
    expect(screen.getByText('3 aguardando, 1 em atraso, 2 em conferência')).toBeOnTheScreen()
    expect(screen.getByText('6 cobranças de 2 devedores')).toBeOnTheScreen()
  })

  it('os lançamentos abrem com o período do mês', async () => {
    const { falsa, consultas } = api()
    await abrirApp(falsa)

    await fireEvent.press(await atalho('Ver os lançamentos do mês'))

    expect(await escolhida('Lançamentos')).toBeOnTheScreen()
    await waitFor(() =>
      expect(consultas.some((c) => /^lancamentos.*de=2026-12-01.*ate=2026-12-31/.test(c))).toBe(true),
    )
    expect(consultas.filter((c) => c.startsWith('lancamentos') && !c.includes('de='))).toEqual([])
  })

  it('as saídas abrem na fila de prestação', async () => {
    const { falsa, consultas } = api()
    await abrirApp(falsa)

    await fireEvent.press(await atalho(PRESTACOES))

    expect(await escolhida('Saídas')).toBeOnTheScreen()
    await waitFor(() => expect(consultas.some((c) => /^saidas.*pendentes_prestacao=true/.test(c))).toBe(true))
  })

  it('as cobranças abrem só com as inadimplentes, e trocar de opção descarta o filtro', async () => {
    const { falsa, consultas } = api()
    await abrirApp(falsa)

    await fireEvent.press(await atalho(INADIMPLENCIA))

    expect(await escolhida('Gestão')).toBeOnTheScreen()
    await waitFor(() => expect(consultas.some((c) => /^cobrancas.*inadimplentes=true/.test(c))).toBe(true))

    await fireEvent.press(screen.getByRole('tab', { name: 'Minhas' }))
    const antes = consultas.length
    await fireEvent.press(screen.getByRole('tab', { name: 'Gestão' }))

    await waitFor(() => expect(consultas.length).toBeGreaterThan(antes))
    expect(consultas.slice(antes).filter((c) => c.includes('inadimplentes'))).toEqual([])
  })

  it('a fila abre as aprovações em pendências, mesmo que "Todas" estivesse escolhida', async () => {
    await abrirApp(api().falsa)

    await fireEvent.press(await screen.findByRole('tab', { name: 'Aprovações' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Todas' }))
    await irAoInicio()
    await fireEvent.press(await atalho('4 na sua fila'))

    expect(await escolhida('Pendências')).toBeOnTheScreen()
  })

  it('voltar à aba não reaplica o atalho', async () => {
    await abrirApp(api().falsa)

    await fireEvent.press(await atalho(PRESTACOES))
    await escolhida('Saídas')
    await fireEvent.press(screen.getByRole('tab', { name: 'Minhas' }))
    await irAoInicio()
    await fireEvent.press(screen.getByRole('tab', { name: 'Financeiro' }))

    expect(await escolhida('Minhas')).toBeOnTheScreen()
  })

  it('o mesmo atalho tocado de novo é aplicado de novo', async () => {
    await abrirApp(api().falsa)

    await fireEvent.press(await atalho(PRESTACOES))
    await escolhida('Saídas')
    await fireEvent.press(screen.getByRole('tab', { name: 'Minhas' }))
    await irAoInicio()
    await fireEvent.press(await atalho(PRESTACOES))

    expect(await escolhida('Saídas')).toBeOnTheScreen()
  })

  it('um parâmetro desconhecido é ignorado, na opção e na fila', async () => {
    const { falsa, consultas } = api()
    await abrirApp(falsa)
    await screen.findByRole('header', { name: 'Dezembro de 2026' })

    await act(async () => router.push({ pathname: '/financeiro', params: { opcao: 'inexistente' } }))
    expect(await escolhida('Minhas')).toBeOnTheScreen()

    await act(async () =>
      router.push({ pathname: '/financeiro', params: { opcao: 'saidas', fila: 'outra' } }),
    )
    expect(await escolhida('Saídas')).toBeOnTheScreen()
    await waitFor(() => expect(consultas.some((c) => c.startsWith('saidas'))).toBe(true))
    expect(consultas.filter((c) => c.includes('outra'))).toEqual([])
  })

  it.each([
    ['com pagamentos', { quantidade: 1, total: '10.00' }, 'Gestão', /^cobrancas.*situacao=EM_VALIDACAO/],
    ['só com entradas', { quantidade: 0, total: '0.00' }, 'Entradas', /^entradas.*situacao=EM_VALIDACAO/],
  ])('"Esperando validação", %s, abre a lista já filtrada', async (_caso, pagamentos, opcao, consulta) => {
    const { falsa, consultas } = api({ pagamentos, entradas: { quantidade: 2, total: '20.00' } })
    await abrirApp(falsa)

    await fireEvent.press(await atalho(/^Esperando validação,/))

    expect(await escolhida(opcao)).toBeOnTheScreen()
    await waitFor(() => expect(consultas.some((c) => consulta.test(c))).toBe(true))
  })

  it('"Esperando validação" é só texto para quem a API não deixa ver as listas', async () => {
    await abrirApp(apiDoPainel())

    expect(await screen.findByText('Esperando validação')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: /^Esperando validação,/ })).toBeNull()
  })
})
