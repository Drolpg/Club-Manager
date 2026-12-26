import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  CATEGORIA_UNIFORME,
  itemDeCobranca,
  PESSOA_BRUNO,
  PESSOA_CARLA,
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
const COBRANCAS = 'GET /api/v1/financeiro/cobrancas/'
const CATEGORIAS = 'GET /api/v1/financeiro/categorias/'
const PESSOAS = 'GET /api/v1/financeiro/pessoas/'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirGestao(extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      [ACOES]: () => json(200, { acoes: ['ver_cobrancas', 'criar_cobranca', 'criar_cobrancas_em_lote'] }),
      [CATEGORIAS]: () => json(200, [CATEGORIA_MENSALIDADE, CATEGORIA_UNIFORME]),
      [COBRANCAS]: () => json(200, { itens: [], tem_mais: false }),
      ...extras,
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Gestão' }))
  return falsa
}

describe('Cobranças (gestão)', () => {
  it(
    'mostra devedor, aplica filtros de situação, categoria, período e inadimplentes e limpa filtros',
    async () => {
    const item = itemDeCobranca({
      id: '0190e000-0000-7000-8000-000000000051',
      devedor: PESSOA_CARLA,
      descricao: 'Uniforme oficial',
      categoria_id: CATEGORIA_UNIFORME.id,
      categoria_nome: CATEGORIA_UNIFORME.nome,
      valor: '220.00',
      vencimento: '2026-12-15',
    })
    const falsa = await abrirGestao({
      [COBRANCAS]: () => json(200, { itens: [item], tem_mais: false }),
    })

    expect(await screen.findByText('Uniforme oficial')).toBeOnTheScreen()
    expect(screen.getByText('Carla Secretaria')).toBeOnTheScreen()

    const pedidoCat = falsa.pedidos.find((p) => p.rota === CATEGORIAS)
    expect(pedidoCat?.parametros.get('natureza')).toBe('ENTRADA')

    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Atrasada' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Uniforme' }))
    await fireEvent.changeText(screen.getByLabelText('De'), '01/12/2026')
    await fireEvent.changeText(screen.getByLabelText('Até'), '31/12/2026')
    await fireEvent(screen.getByTestId('cobrancas-so-inadimplentes'), 'valueChange', true)

    await waitFor(() => {
      const ultimo = falsa.pedidos.filter((p) => p.rota === COBRANCAS).at(-1)
      expect(ultimo?.parametros.get('situacao')).toBe('ATRASADA')
      expect(ultimo?.parametros.get('categoria_id')).toBe(CATEGORIA_UNIFORME.id)
      expect(ultimo?.parametros.get('de')).toBe('2026-12-01')
      expect(ultimo?.parametros.get('ate')).toBe('2026-12-31')
      expect(ultimo?.parametros.get('inadimplentes')).toBe('true')
    })

    expect(screen.getByRole('button', { name: 'Filtros (5)' })).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Limpar filtros' }))
    await waitFor(() => {
      const ultimo = falsa.pedidos.filter((p) => p.rota === COBRANCAS).at(-1)
      expect(ultimo?.parametros.get('situacao')).toBeNull()
      expect(ultimo?.parametros.get('categoria_id')).toBeNull()
      expect(ultimo?.parametros.get('de')).toBeNull()
      expect(ultimo?.parametros.get('ate')).toBeNull()
      expect(ultimo?.parametros.get('inadimplentes')).toBeNull()
    })
    expect(screen.getByRole('button', { name: 'Filtros' })).toBeOnTheScreen()
  })

  it('pagina com Carregar mais e abre as telas de Nova cobrança e Cobrança em lote', async () => {
    const primeira = itemDeCobranca({ id: '0190e000-0000-7000-8000-000000000061', descricao: 'Cobrança 1' })
    const segunda = itemDeCobranca({ id: '0190e000-0000-7000-8000-000000000062', descricao: 'Cobrança 2' })
    const falsa = await abrirGestao({
      [COBRANCAS]: (pedido) => {
        const antes = new URL(pedido.url).searchParams.get('antes')
        if (!antes) return json(200, { itens: [primeira], tem_mais: true })
        return json(200, { itens: [segunda], tem_mais: false })
      },
    })

    expect(await screen.findByText('Cobrança 1')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }))
    expect(await screen.findByText('Cobrança 2')).toBeOnTheScreen()
    expect(falsa.pedidos.filter((p) => p.rota === COBRANCAS).at(-1)?.parametros.get('antes')).toBe(
      primeira.id,
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Nova cobrança' }))
    expect(await screen.findByTestId('nova-cobranca-voltar')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('nova-cobranca-voltar'))

    await fireEvent.press(await screen.findByRole('button', { name: 'Cobrança em lote' }))
    expect(await screen.findByTestId('lote-cobrancas-voltar')).toBeOnTheScreen()
  })

  it('filtra pela pessoa com a lista que a API libera, e a busca acha pelo nome', async () => {
    const falsa = await abrirGestao({ [PESSOAS]: () => json(200, [PESSOA_BRUNO, PESSOA_CARLA]) })
    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }))
    await fireEvent.changeText(await screen.findByLabelText('Buscar pessoa'), 'carla')
    expect(screen.queryByRole('radio', { name: PESSOA_BRUNO.nome })).toBeNull()
    await fireEvent.press(screen.getByRole('radio', { name: PESSOA_CARLA.nome }))

    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === COBRANCAS).at(-1)?.parametros.get('devedor_id')).toBe(
        PESSOA_CARLA.id,
      ),
    )
    expect(falsa.pedidos.find((p) => p.rota === PESSOAS)?.parametros.get('finalidade')).toBe('devedor')
    expect(screen.getByRole('button', { name: 'Filtros (1)' })).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Limpar filtros' }))
    await waitFor(() =>
      expect(
        falsa.pedidos.filter((p) => p.rota === COBRANCAS).at(-1)?.parametros.get('devedor_id'),
      ).toBeNull(),
    )
    expect(screen.getByLabelText('Buscar pessoa')).toHaveDisplayValue('')
  })

  it('sem pessoas liberadas pela API, o filtro por pessoa não aparece', async () => {
    const falsa = await abrirGestao({ [PESSOAS]: () => json(200, []) })
    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }))
    await waitFor(() => expect(falsa.pedidos.some((p) => p.rota === PESSOAS)).toBe(true))

    expect(screen.queryByRole('header', { name: 'Pessoa' })).toBeNull()
    expect(screen.queryByLabelText('Buscar pessoa')).toBeNull()
  })
})
