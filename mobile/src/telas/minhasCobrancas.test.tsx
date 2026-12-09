import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  itemDeCobranca,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const MINHAS = 'GET /api/v1/financeiro/minhas-cobrancas/'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirMinhas(extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(rotasBaseFinanceiro(extras))
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await screen.findByRole('header', { name: 'Financeiro' })
  return falsa
}

describe('Minhas cobranças', () => {
  it(
    'lista 20 por vez com reais, vencimento sem fuso, situação e Carregar mais com cursor antes',
    async () => {
    const primeira = itemDeCobranca({
      id: '0190e000-0000-7000-8000-000000000010',
      descricao: 'Mensalidade novembro',
      valor: '1500.00',
      vencimento: '2026-12-09',
      situacao: 'ATRASADA',
    })
    const segunda = itemDeCobranca({
      id: '0190e000-0000-7000-8000-000000000020',
      descricao: 'Taxa de torneio',
      valor: '80.50',
      vencimento: '2026-12-25',
      situacao: 'ABERTA',
    })
    const falsa = await abrirMinhas({
      [MINHAS]: (pedido) => {
        const antes = new URL(pedido.url).searchParams.get('antes')
        if (!antes) return json(200, { itens: [primeira], tem_mais: true })
        return json(200, { itens: [segunda], tem_mais: false })
      },
    })

    expect(await screen.findByText('Mensalidade novembro')).toBeOnTheScreen()
    expect(screen.getByText('R$\u00a01.500,00')).toBeOnTheScreen()
    expect(screen.getByText('Vence em 09/12/2026')).toBeOnTheScreen()
    expect(screen.getByText('Atrasada')).toBeOnTheScreen()

    const primeiroPedido = falsa.pedidos.find((p) => p.rota === MINHAS)
    expect(primeiroPedido?.parametros.get('limite')).toBe('20')
    expect(primeiroPedido?.parametros.get('antes')).toBeNull()

    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }))
    expect(await screen.findByText('Taxa de torneio')).toBeOnTheScreen()

    const pedidosLista = falsa.pedidos.filter((p) => p.rota === MINHAS)
    expect(pedidosLista.at(-1)?.parametros.get('antes')).toBe(primeira.id)
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('filtra por Situação, mostra contagem no botão e limpa filtros', async () => {
    const falsa = await abrirMinhas({
      [MINHAS]: () => json(200, { itens: [itemDeCobranca()], tem_mais: false }),
    })

    await screen.findByText('Mensalidade de dezembro')
    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Paga' }))

    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === MINHAS).at(-1)?.parametros.get('situacao')).toBe('PAGA'),
    )
    expect(screen.getByRole('button', { name: 'Filtros (1)' })).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Limpar filtros' }))
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === MINHAS).at(-1)?.parametros.get('situacao')).toBeNull(),
    )
    expect(screen.getByRole('button', { name: 'Filtros' })).toBeOnTheScreen()
  })

  it('puxa para atualizar e abre o detalhe ao tocar em um item', async () => {
    const item = itemDeCobranca({ id: '0190e000-0000-7000-8000-000000000033' })
    const falsa = await abrirMinhas({
      [MINHAS]: () => json(200, { itens: [item], tem_mais: false }),
      [`GET /api/v1/financeiro/cobrancas/${item.id}/`]: () => json(200, detalheDaCobranca({ id: item.id })),
      [`GET /api/v1/financeiro/cobrancas/${item.id}/historico/`]: () => json(200, []),
    })

    await screen.findByText('Mensalidade de dezembro')
    const antes = falsa.pedidos.filter((p) => p.rota === MINHAS).length
    const lista = screen.getByTestId('minhas-cobrancas-lista')
    await act(async () => {
      lista.props.refreshControl.props.onRefresh()
    })
    await waitFor(() => expect(falsa.pedidos.filter((p) => p.rota === MINHAS).length).toBeGreaterThan(antes))

    await fireEvent.press(screen.getByTestId(`cobranca-${item.id}`))
    expect(await screen.findByTestId('cobranca-voltar')).toBeOnTheScreen()
  })
})
