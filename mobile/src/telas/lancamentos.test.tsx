import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { CATEGORIA_TRANSPORTE, lancamentoFalso, rotasDeSaidas } from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const LANCAMENTOS = 'GET /api/v1/financeiro/lancamentos/'
const CATEGORIAS = 'GET /api/v1/financeiro/categorias/'
const CATEGORIA_MENSALIDADE = {
  id: '0190d000-0000-7000-8000-0000000000c2',
  nome: 'Mensalidade',
  natureza: 'ENTRADA',
  ativa: true,
  criada_em: '2026-01-10T10:00:00Z',
}
const REGISTRO_ID = '0190d000-0000-7000-8000-000000000081'
const ORIGEM_ID = '0190d000-0000-7000-8000-000000000082'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function criarApi(extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_lancamentos'] }),
      ...rotasDeSaidas([], {
        [LANCAMENTOS]: () => json(200, { itens: [lancamentoFalso()], tem_mais: false }),
        [CATEGORIAS]: () => json(200, [CATEGORIA_MENSALIDADE]),
      }),
      ...extras,
    }),
  )
}

async function abrirLancamentos(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Lançamentos' }))
}

function pedidos(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  return falsa.pedidos.filter((p) => p.rota === LANCAMENTOS)
}

function respostaCom(...itens: ReturnType<typeof lancamentoFalso>[]): Responder {
  return () => json(200, { itens, tem_mais: false })
}

describe('lançamentos (RF-104, RF-168)', () => {
  it('mostra cada lançamento com os campos e o valor como vieram da API', async () => {
    await abrirLancamentos(
      criarApi({
        [LANCAMENTOS]: respostaCom(
          lancamentoFalso({
            valor_realizado: '280.00',
            estado: 'REALIZADO',
            realizado_em: '2026-11-28',
          }),
        ),
      }),
    )

    const item = await screen.findByTestId(`lancamento-SAIDA-${'0190d000-0000-7000-8000-000000000001'}`)
    expect(within(item).getByText('20/11/2026')).toBeOnTheScreen()
    expect(within(item).getByText('Saída')).toBeOnTheScreen()
    expect(within(item).getByText('Fretamento do ônibus')).toBeOnTheScreen()
    expect(within(item).getByText(CATEGORIA_TRANSPORTE.nome)).toBeOnTheScreen()
    expect(within(item).getByText('Ana Diretora')).toBeOnTheScreen()
    expect(within(item).getByText('R$ 300,00')).toBeOnTheScreen()
    expect(within(item).getByText('Realizado: R$ 280,00')).toBeOnTheScreen()
    expect(within(item).getByText('Realizado')).toBeOnTheScreen()
    expect(within(item).getByText('Realizado em 28/11/2026')).toBeOnTheScreen()
  })

  it('o estorno vem com o sinal da API, e a devolução ganha o sufixo, sem o realizado', async () => {
    await abrirLancamentos(
      criarApi({
        [LANCAMENTOS]: respostaCom(
          lancamentoFalso({ tipo: 'ESTORNO', id: REGISTRO_ID, valor: '-100.00', estado: 'ESTORNADO' }),
          lancamentoFalso({ tipo: 'ENTRADA', subtipo: 'DEVOLUCAO', id: ORIGEM_ID, estado: 'EM_VALIDACAO' }),
        ),
      }),
    )

    const estorno = await screen.findByTestId(`lancamento-ESTORNO-${REGISTRO_ID}`)
    expect(within(estorno).getByText('-R$ 100,00')).toBeOnTheScreen()
    expect(within(estorno).getByText('Estornado')).toBeOnTheScreen()
    const devolucao = screen.getByTestId(`lancamento-ENTRADA-${ORIGEM_ID}`)
    expect(within(devolucao).getByText('Entrada (devolução)')).toBeOnTheScreen()
    expect(within(devolucao).getByText('Em validação')).toBeOnTheScreen()
    expect(within(devolucao).queryByText(/^Realizado/)).toBeNull()
  })

  it('filtra por período, tipo, estado e categoria ativa, conta os filtros e limpa', async () => {
    const falsa = criarApi()
    await abrirLancamentos(falsa)
    await screen.findByText('Fretamento do ônibus')
    expect(falsa.pedidos.some((p) => p.rota === CATEGORIAS)).toBe(false)

    await fireEvent.press(screen.getByTestId('lancamentos-filtros'))
    await fireEvent.changeText(screen.getByTestId('lancamentos-filtro-de'), '01/11/2026')
    await fireEvent.changeText(screen.getByTestId('lancamentos-filtro-ate'), '30/11/2026')
    await fireEvent.press(screen.getByTestId('lancamentos-tipo-SAIDA'))
    await fireEvent.press(screen.getByTestId('lancamentos-estado-REALIZADO'))
    await fireEvent.press(await screen.findByTestId(`lancamentos-categoria-${CATEGORIA_MENSALIDADE.id}`))

    await waitFor(() =>
      expect(pedidos(falsa).at(-1)?.parametros.get('categoria_id')).toBe(CATEGORIA_MENSALIDADE.id),
    )
    const consulta = pedidos(falsa).at(-1)!.parametros
    expect(consulta.get('de')).toBe('2026-11-01')
    expect(consulta.get('ate')).toBe('2026-11-30')
    expect(consulta.get('tipo')).toBe('SAIDA')
    expect(consulta.get('estado')).toBe('REALIZADO')
    const categorias = falsa.pedidos.filter((p) => p.rota === CATEGORIAS).at(-1)!
    expect([...categorias.parametros.keys()]).toEqual([])
    expect(screen.getByTestId('lancamentos-filtros')).toHaveTextContent('Filtros (5)')
    expect(screen.getAllByRole('radio', { name: 'Todos' })).toHaveLength(2)

    await fireEvent.press(screen.getByTestId('lancamentos-limpar-filtros'))
    await waitFor(() => expect(pedidos(falsa).at(-1)?.parametros.has('tipo')).toBe(false))
    const limpa = pedidos(falsa).at(-1)!.parametros
    expect(['de', 'ate', 'estado', 'categoria_id'].some((chave) => limpa.has(chave))).toBe(false)
    expect(screen.getByTestId('lancamentos-filtros')).toHaveTextContent('Filtros')
  })

  it('o período invertido mostra o erro da API abaixo de "Até"', async () => {
    const mensagem = 'A data final deve ser igual ou posterior à inicial.'
    const invertido = erroDaApi(400, 'VALIDATION_ERROR', 'Dados inválidos.', { ate: [mensagem] })
    const falsa = criarApi({
      [LANCAMENTOS]: (pedido) =>
        new URL(pedido.url).searchParams.get('ate') === '2026-11-01'
          ? invertido()
          : json(200, { itens: [lancamentoFalso()], tem_mais: false }),
    })
    await abrirLancamentos(falsa)
    await screen.findByText('Fretamento do ônibus')

    await fireEvent.press(screen.getByTestId('lancamentos-filtros'))
    await fireEvent.changeText(screen.getByTestId('lancamentos-filtro-de'), '30/11/2026')
    await fireEvent.changeText(screen.getByTestId('lancamentos-filtro-ate'), '01/11/2026')

    expect(await screen.findByText(mensagem)).toBeOnTheScreen()
    expect(screen.getByTestId('lancamentos-filtro-ate')).toBeOnTheScreen()
  })

  it('pagina pelo cursor {tipo}:{id} do último item, com puxar para atualizar', async () => {
    const primeiro = lancamentoFalso({ tipo: 'COBRANCA', id: REGISTRO_ID, descricao: 'Primeiro' })
    const segundo = lancamentoFalso({ id: ORIGEM_ID, descricao: 'Segundo' })
    const falsa = criarApi({
      [LANCAMENTOS]: (pedido) =>
        new URL(pedido.url).searchParams.get('antes')
          ? json(200, { itens: [segundo], tem_mais: false })
          : json(200, { itens: [primeiro], tem_mais: true }),
    })
    await abrirLancamentos(falsa)
    await screen.findByText('Primeiro')

    await fireEvent.press(screen.getByTestId('lancamentos-carregar-mais'))
    expect(await screen.findByText('Segundo')).toBeOnTheScreen()
    expect(pedidos(falsa).at(-1)!.parametros.get('antes')).toBe(`COBRANCA:${REGISTRO_ID}`)
    expect(pedidos(falsa).at(-1)!.parametros.get('limite')).toBe('20')

    const antes = pedidos(falsa).length
    await act(async () => {
      screen.getByTestId('lancamentos-lista').props.refreshControl.props.onRefresh()
    })
    await waitFor(() => expect(pedidos(falsa).length).toBeGreaterThan(antes))
  })

  it.each([
    ['a cobrança', lancamentoFalso({ tipo: 'COBRANCA', id: REGISTRO_ID }), `cobrancas/${REGISTRO_ID}`],
    ['a entrada', lancamentoFalso({ tipo: 'ENTRADA', id: REGISTRO_ID }), `entradas/${REGISTRO_ID}`],
    ['a saída', lancamentoFalso({ tipo: 'SAIDA', id: REGISTRO_ID }), `saidas/${REGISTRO_ID}`],
    [
      'a devolução (abre a saída de origem)',
      lancamentoFalso({
        tipo: 'ENTRADA',
        subtipo: 'DEVOLUCAO',
        id: REGISTRO_ID,
        original: { tipo: 'SAIDA', id: ORIGEM_ID },
      }),
      `saidas/${ORIGEM_ID}`,
    ],
    [
      'o estorno (abre o original)',
      lancamentoFalso({ tipo: 'ESTORNO', id: REGISTRO_ID, original: { tipo: 'ENTRADA', id: ORIGEM_ID } }),
      `entradas/${ORIGEM_ID}`,
    ],
  ])('tocar n%s abre o detalhe certo', async (_nome, item, caminho) => {
    const rota = `GET /api/v1/financeiro/${caminho}/`
    const falsa = criarApi({ [LANCAMENTOS]: respostaCom(item), [rota]: erroDaApi(404, 'NOT_FOUND') })
    await abrirLancamentos(falsa)

    await fireEvent.press(await screen.findByTestId(`lancamento-${item.tipo}-${item.id}`))

    expect(await screen.findByText(/^Não encontrado\. Volte/)).toBeOnTheScreen()
    expect(falsa.pedidos.some((p) => p.rota === rota)).toBe(true)
  })

  it('vazia mostra o texto do catálogo', async () => {
    await abrirLancamentos(criarApi({ [LANCAMENTOS]: respostaCom() }))

    expect(await screen.findByText('Nenhum lançamento com esses filtros.')).toBeOnTheScreen()
  })
})
