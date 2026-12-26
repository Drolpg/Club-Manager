import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  entradaFalsa,
  recorrenciaFalsa,
  resumoDeEntradas,
  rotasDeEntradas,
} from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { estornoFalso, lancamentoFalso, rotasDeSaidas, saidaFalsa } from '@/test/saidasELancamentosFalso'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const A = '0190f000-0000-7000-8000-0000000000a1'
const B = '0190f000-0000-7000-8000-0000000000b2'
const ACOES = ['ver_entradas', 'ver_saidas', 'ver_lancamentos', 'ver_recorrencias']
const pagina = (itens: unknown[]) => json(200, { itens, tem_mais: false })

// Cada lista com dois itens: a área que a abre, a rota e o testID de uma linha.
const LISTAS = [
  {
    nome: 'entradas',
    area: 'Entradas',
    rota: 'GET /api/v1/financeiro/entradas/',
    itens: [entradaFalsa({ id: A }), entradaFalsa({ id: B })],
    linha: (id: string) => `entrada-${id}`,
    valor: 'R$ 1.500,00',
  },
  {
    nome: 'saídas',
    area: 'Saídas',
    rota: 'GET /api/v1/financeiro/saidas/',
    itens: [saidaFalsa({ id: A }), saidaFalsa({ id: B })],
    linha: (id: string) => `saida-${id}`,
    valor: null,
  },
  {
    nome: 'lançamentos',
    area: 'Lançamentos',
    rota: 'GET /api/v1/financeiro/lancamentos/',
    itens: [lancamentoFalso({ id: A }), lancamentoFalso({ id: B })],
    linha: (id: string) => `lancamento-SAIDA-${id}`,
    valor: 'R$ 300,00',
  },
  {
    nome: 'estornos',
    area: null,
    rota: 'GET /api/v1/financeiro/estornos/',
    itens: [estornoFalso({ id: A }), estornoFalso({ id: B })],
    linha: (id: string) => `estorno-${id}`,
    valor: 'R$ 80,00',
  },
]
type Lista = (typeof LISTAS)[number]

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  mockEscala = 1
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Elemento = { props: { style?: unknown } }
const estilo = (elemento: Elemento) =>
  StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>

async function abrir(area: string | null, extras: Record<string, Responder> = {}) {
  const api = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ACOES }),
      ...rotasDeEntradas(),
      ...rotasDeSaidas(),
      ...extras,
    }),
  )
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  if (area) {
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: area }))
  } else {
    await act(async () => router.push('/estornos'))
  }
  return api
}

const abrirLista = (lista: Lista) => abrir(lista.area, { [lista.rota]: () => pagina(lista.itens) })

describe.each(LISTAS)('$nome como em Minhas (RF-164, RF-165, RNF-21)', (lista) => {
  it('é um cartão só, com divisória entre as linhas', async () => {
    await abrirLista(lista)
    const primeira = await screen.findByTestId(lista.linha(A))
    const segunda = screen.getByTestId(lista.linha(B))
    const [faixaA, faixaB] = [A, B].map((id) => estilo(screen.getByTestId(`linha-${id}`)))

    expect(faixaA).toMatchObject({ borderTopLeftRadius: 22, borderTopWidth: 1, paddingHorizontal: 18 })
    expect(faixaA!.borderBottomLeftRadius).toBeUndefined()
    expect(faixaB).toMatchObject({ borderBottomLeftRadius: 22, borderBottomWidth: 1 })
    expect(estilo(primeira).borderTopWidth).toBeUndefined()
    expect(estilo(segunda).borderTopWidth).toBe(1)
  })

  it('o valor fica à direita, numa linha que encolhe em vez de quebrar', async () => {
    if (!lista.valor) return
    await abrirLista(lista)
    const valor = within(await screen.findByTestId(lista.linha(A))).getByText(lista.valor)

    expect(estilo(valor).fontSize).toBe(16)
    expect(valor.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
  })

  it.each([
    [1.3, 'row'],
    [2, 'column'],
  ])('com a letra a %s, o que está à direita fica em %s', async (escala, direcao) => {
    mockEscala = escala
    await abrirLista(lista)
    expect(estilo(await screen.findByTestId(lista.linha(A))).flexDirection).toBe(direcao)
  })

  it('anuncia o carregamento; em falha, "Tentar de novo" recupera; vazia, diz que não há', async () => {
    let falhar: () => void = () => undefined
    const api = await abrir(lista.area, {
      [lista.rota]: () =>
        new Promise((resolver) => {
          falhar = () => resolver(erroDaApi(500, 'INTERNAL_ERROR')() as Response)
        }),
    })
    expect(await screen.findByLabelText('Carregando')).toBeOnTheScreen()
    await act(async () => falhar())
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    api.rotas[lista.rota] = () => pagina([])
    await fireEvent.press(tentar)

    expect(await screen.findByText(/^Nenhum/)).toBeOnTheScreen()
    expect(screen.queryByLabelText('Carregando')).toBeNull()
  })
})

describe('destaques e filtros das listas do financeiro (RF-164, RNF-21)', () => {
  it('o resumo das entradas é o destaque, com o total da API em 40', async () => {
    await abrir('Entradas', { 'GET /api/v1/financeiro/entradas/resumo/': resumoDeEntradas('1580.50', 2) })
    const resumo = within(await screen.findByTestId('entradas-resumo'))

    expect(resumo.getByText('Total validado (2)')).toBeOnTheScreen()
    expect(estilo(resumo.getByText('R$ 1.580,50')).fontSize).toBe(40)
  })

  it('a visão do caixa é o destaque das saídas, com as três cifras da API e nenhuma soma', async () => {
    await abrir('Saídas')
    const caixa = within(await screen.findByTestId('visao-do-caixa'))

    expect(screen.getByTestId('visao-do-caixa-filete', { includeHiddenElements: true })).toBeOnTheScreen()
    const valores = caixa.getAllByText(/^R\$/).map((valor) => String(valor.props.children))
    expect(valores.map((valor) => valor.replace(/\s/g, ' '))).toEqual([
      'R$ 5.000,00',
      'R$ 1.200,00',
      'R$ 300,00',
    ])
  })

  it.each([
    ['Entradas', 'entradas'],
    ['Saídas', 'saidas'],
    ['Lançamentos', 'lancamentos'],
    ['Recorrências', 'recorrencias'],
  ])('os filtros de %s abrem num cartão', async (area, prefixo) => {
    await abrir(area, { 'GET /api/v1/financeiro/recorrencias/': () => json(200, []) })
    await fireEvent.press(await screen.findByTestId(`${prefixo}-filtros`))
    expect(estilo(screen.getByTestId(`${prefixo}-painel-de-filtros`))).toMatchObject({ borderRadius: 22 })
  })

  it('cada recorrência é um cartão, como em Aprovações', async () => {
    const item = recorrenciaFalsa({ acoes: ['editar', 'desativar'] })
    await abrir('Recorrências', { 'GET /api/v1/financeiro/recorrencias/': () => json(200, [item]) })
    const cartao = await screen.findByTestId(`recorrencia-${item.id}`)

    expect(estilo(cartao)).toMatchObject({ borderRadius: 22, padding: 20 })
    expect(estilo(within(cartao).getByText('Mensalidade do clube')).fontSize).toBe(16)
  })
})
