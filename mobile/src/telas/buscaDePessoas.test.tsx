import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  recorrenciaFalsa,
  rotasDeEntradas,
} from '@/test/entradasERecorrenciasFalso'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  CHAVE_PIX_PADRAO,
  detalheDaCobranca,
  paginaDeCobrancas,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  REFERENCIAS_DE_GASTOS,
  rotasDeSaidas,
} from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const PESSOA_JOAO = { id: '0190a0b0-0000-7000-8000-000000000101', nome: 'João Silva' }
const PESSOA_MONICA = { id: '0190a0b0-0000-7000-8000-000000000102', nome: 'Mônica Souza' }
const PESSOAS_LISTA = [PESSOA_BRUNO, PESSOA_JOAO, PESSOA_MONICA]

const CRIAR_LOTE = 'POST /api/v1/financeiro/cobrancas/lote/'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function criarApi() {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () =>
        json(200, {
          acoes: [
            'ver_cobrancas',
            'criar_cobranca',
            'criar_cobrancas_em_lote',
            'ver_recorrencias',
            'ver_suspensoes',
            'criar_suspensao',
            'ver_saidas',
          ],
        }),
      'GET /api/v1/financeiro/cobrancas/': paginaDeCobrancas([]),
      'GET /api/v1/financeiro/categorias/': () => json(200, [CATEGORIA_MENSALIDADE]),
      'GET /api/v1/financeiro/chaves-pix/': () => json(200, [CHAVE_PIX_PADRAO]),
      'GET /api/v1/financeiro/pessoas/': () => json(200, PESSOAS_LISTA),
      [CRIAR_LOTE]: () => json(201, [detalheDaCobranca()]),
      ...rotasDeEntradas(),
      ...rotasDeSaidas([], {
        'GET /api/v1/financeiro/referencias-gastos/': () =>
          json(200, { ...REFERENCIAS_DE_GASTOS, diretores_ativos: PESSOAS_LISTA }),
      }),
      'GET /api/v1/financeiro/recorrencias/': () =>
        json(200, [
          recorrenciaFalsa({ id: '0190f100-0000-7000-8000-000000000101', devedor: PESSOA_JOAO }),
          recorrenciaFalsa({ id: '0190f100-0000-7000-8000-000000000102', devedor: PESSOA_MONICA }),
        ]),
      'GET /api/v1/financeiro/suspensoes/': () => json(200, []),
    }),
  )
}

describe('busca local nos seletores e filtros de pessoas (RNF-16, RNF-21)', () => {
  it('filtra localmente em nova cobrança sem novas requisições e mostra estado vazio', async () => {
    const falsa = criarApi()
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/cobranca/nova'))
    await screen.findByText('João Silva')

    const antes = falsa.pedidos.length
    const busca = screen.getByTestId('devedor-busca')
    expect(busca.props.accessibilityLabel).toBe('Buscar pessoa')

    await fireEvent.changeText(busca, 'joao')
    expect(screen.getByText('João Silva')).toBeOnTheScreen()
    expect(screen.queryByText('Mônica Souza')).toBeNull()
    expect(screen.queryByText('Bruno Tesoureiro')).toBeNull()

    await fireEvent.changeText(busca, 'zzzz')
    expect(screen.getByText('Nenhuma pessoa encontrada.')).toBeOnTheScreen()
    expect(falsa.pedidos).toHaveLength(antes)
  })

  it('em cobrança em lote preserva pessoas marcadas ao filtrar e ao limpar a busca', async () => {
    const falsa = criarApi()
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/cobranca/lote'))
    await screen.findByText('João Silva')

    const antes = falsa.pedidos.length
    const busca = screen.getByTestId('devedor-busca')

    await fireEvent.changeText(busca, 'joao')
    await fireEvent.press(screen.getByTestId(`devedor-${PESSOA_JOAO.id}`))
    await fireEvent.changeText(busca, 'monica')
    await fireEvent.press(screen.getByTestId(`devedor-${PESSOA_MONICA.id}`))
    await fireEvent.changeText(busca, '')

    expect(screen.getByTestId(`devedor-${PESSOA_JOAO.id}`)).toBeChecked()
    expect(screen.getByTestId(`devedor-${PESSOA_MONICA.id}`)).toBeChecked()
    expect(falsa.pedidos).toHaveLength(antes)

    await fireEvent.press(screen.getByText('Mensalidade'))
    await fireEvent.changeText(screen.getByLabelText('Descrição'), 'Rateio')
    await fireEvent.changeText(screen.getByLabelText('Valor (R$)'), '50,00')
    await fireEvent.changeText(screen.getByLabelText('Vencimento'), '10/01/2027')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar em lote' }))
    await fireEvent.press(screen.getByTestId('lote-confirmar'))

    await waitFor(() => expect(falsa.pedidos.some((p) => p.rota === CRIAR_LOTE)).toBe(true))
    expect(falsa.pedidos.find((p) => p.rota === CRIAR_LOTE)?.corpo).toMatchObject({
      devedor_ids: [PESSOA_JOAO.id, PESSOA_MONICA.id],
    })
  })

  it('filtra localmente em nova suspensão sem novos pedidos à API', async () => {
    const falsa = criarApi()
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/suspensao/nova'))
    await screen.findByText('Mônica Souza')

    const antes = falsa.pedidos.length
    const busca = screen.getByTestId('suspensao-pessoa-busca')
    await fireEvent.changeText(busca, 'monica')
    expect(screen.getByText('Mônica Souza')).toBeOnTheScreen()
    expect(screen.queryByText('João Silva')).toBeNull()

    await fireEvent.changeText(busca, 'zzzz')
    expect(screen.getByText('Nenhuma pessoa encontrada.')).toBeOnTheScreen()
    expect(falsa.pedidos).toHaveLength(antes)
  })

  it('filtra localmente o solicitante nos filtros de saídas mantendo Todos', async () => {
    const falsa = criarApi()
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Saídas' }))
    await fireEvent.press(await screen.findByTestId('saidas-filtros'))
    await screen.findByTestId(`saidas-solicitante-${PESSOA_JOAO.id}`)

    const antes = falsa.pedidos.length
    const busca = screen.getByTestId('saidas-solicitante-busca')
    await fireEvent.changeText(busca, 'joao')
    expect(screen.getByTestId('saidas-solicitante-todas')).toBeOnTheScreen()
    expect(screen.getByTestId(`saidas-solicitante-${PESSOA_JOAO.id}`)).toBeOnTheScreen()
    expect(screen.queryByTestId(`saidas-solicitante-${PESSOA_MONICA.id}`)).toBeNull()

    await fireEvent.changeText(busca, 'zzzz')
    expect(screen.getByTestId('saidas-solicitante-todas')).toBeOnTheScreen()
    expect(screen.getByText('Nenhuma pessoa encontrada.')).toBeOnTheScreen()
    expect(falsa.pedidos).toHaveLength(antes)
  })

  it('filtra localmente a pessoa nos filtros de recorrências mantendo Todas', async () => {
    const falsa = criarApi()
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Recorrências' }))
    await fireEvent.press(await screen.findByTestId('recorrencias-filtros'))
    await screen.findByTestId(`recorrencias-pessoa-${PESSOA_MONICA.id}`)

    const antes = falsa.pedidos.length
    const busca = screen.getByTestId('recorrencias-pessoa-busca')
    await fireEvent.changeText(busca, 'monica')
    expect(screen.getByTestId('recorrencias-pessoa-todas')).toBeOnTheScreen()
    expect(screen.getByTestId(`recorrencias-pessoa-${PESSOA_MONICA.id}`)).toBeOnTheScreen()
    expect(screen.queryByTestId(`recorrencias-pessoa-${PESSOA_JOAO.id}`)).toBeNull()

    await fireEvent.changeText(busca, 'zzzz')
    expect(screen.getByTestId('recorrencias-pessoa-todas')).toBeOnTheScreen()
    expect(screen.getByText('Nenhuma pessoa encontrada.')).toBeOnTheScreen()
    expect(falsa.pedidos).toHaveLength(antes)
  })
})
