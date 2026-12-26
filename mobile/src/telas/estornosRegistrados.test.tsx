import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { apiFinanceiroFalsa, PESSOA_BRUNO, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { estornoFalso, rotasDeSaidas, saidaFalsa } from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ESTORNOS = 'GET /api/v1/financeiro/estornos/'
const ACOES = 'GET /api/v1/financeiro/acoes/'
const ALVO_ID = '0190d000-0000-7000-8000-000000000061'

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
      [ACOES]: () => json(200, { acoes: ['ver_saidas', 'ver_lancamentos'] }),
      ...rotasDeSaidas([saidaFalsa()], {
        [ESTORNOS]: () => json(200, { itens: [estornoFalso()], tem_mais: false }),
      }),
      ...extras,
    }),
  )
}

// Como o usuário chega: aba Financeiro → Saídas → "Estornos registrados".
async function abrirEstornos(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Saídas' }))
  await fireEvent.press(await screen.findByRole('button', { name: 'Estornos registrados' }))
}

function pedidos(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  return falsa.pedidos.filter((p) => p.rota === ESTORNOS)
}

describe('estornos registrados (RF-083, RF-165)', () => {
  it('mostra o alvo, o valor, o motivo, a justificativa, quem registrou e quando', async () => {
    await abrirEstornos(criarApi())

    expect(await screen.findByRole('header', { name: 'Estornos registrados' })).toBeOnTheScreen()
    const item = await screen.findByTestId('estorno-0190d000-0000-7000-8000-000000000051')
    expect(within(item).getByText('Saída')).toBeOnTheScreen()
    expect(within(item).getByText('R$ 80,00')).toBeOnTheScreen()
    expect(within(item).getByText('Lançado em duplicidade')).toBeOnTheScreen()
    expect(within(item).getByText('O gasto foi pago duas vezes.')).toBeOnTheScreen()
    expect(within(item).getByText(new RegExp(PESSOA_BRUNO.nome))).toBeOnTheScreen()
    expect(within(item).getByText(/25\/11\/2026/)).toBeOnTheScreen()
    expect(within(item).getByRole('button', { name: 'Abrir o registro' })).toBeOnTheScreen()
  })

  it('filtra pelo alvo do estorno e "Todos" tira o filtro', async () => {
    const falsa = criarApi()
    await abrirEstornos(falsa)
    await screen.findByTestId('estorno-0190d000-0000-7000-8000-000000000051')
    expect(pedidos(falsa).at(-1)!.parametros.has('alvo_tipo')).toBe(false)

    await fireEvent.press(screen.getByRole('radio', { name: 'Entrada' }))
    await waitFor(() => expect(pedidos(falsa).at(-1)!.parametros.get('alvo_tipo')).toBe('ENTRADA'))
    await fireEvent.press(screen.getByRole('radio', { name: 'Cobrança' }))
    await waitFor(() => expect(pedidos(falsa).at(-1)!.parametros.get('alvo_tipo')).toBe('COBRANCA'))
    await fireEvent.press(screen.getByRole('radio', { name: 'Todos' }))
    await waitFor(() => expect(pedidos(falsa).at(-1)!.parametros.has('alvo_tipo')).toBe(false))
    expect(screen.getByText('Alvo do estorno')).toBeOnTheScreen()
  })

  it('pagina de 20 em 20 pelo id do último item, com puxar para atualizar', async () => {
    const primeiro = estornoFalso({ id: '0190d000-0000-7000-8000-000000000071', justificativa: 'Primeiro' })
    const segundo = estornoFalso({ id: '0190d000-0000-7000-8000-000000000072', justificativa: 'Segundo' })
    const falsa = criarApi({
      [ESTORNOS]: (pedido) =>
        new URL(pedido.url).searchParams.get('antes')
          ? json(200, { itens: [segundo], tem_mais: false })
          : json(200, { itens: [primeiro], tem_mais: true }),
    })
    await abrirEstornos(falsa)
    await screen.findByText('Primeiro')

    await fireEvent.press(screen.getByTestId('estornos-carregar-mais'))
    expect(await screen.findByText('Segundo')).toBeOnTheScreen()
    expect(pedidos(falsa).at(-1)!.parametros.get('antes')).toBe(primeiro.id)
    expect(pedidos(falsa).at(-1)!.parametros.get('limite')).toBe('20')
    expect(screen.queryByTestId('estornos-carregar-mais')).toBeNull()

    const antes = pedidos(falsa).length
    await act(async () => {
      screen.getByTestId('estornos-lista').props.refreshControl.props.onRefresh()
    })
    await waitFor(() => expect(pedidos(falsa).length).toBeGreaterThan(antes))
  })

  it.each([
    ['SAIDA', `GET /api/v1/financeiro/saidas/${ALVO_ID}/`],
    ['ENTRADA', `GET /api/v1/financeiro/entradas/${ALVO_ID}/`],
    ['COBRANCA', `GET /api/v1/financeiro/cobrancas/${ALVO_ID}/`],
  ])('"Abrir o registro" de um estorno de %s abre o detalhe do original', async (alvo, rota) => {
    const falsa = criarApi({
      [ESTORNOS]: () =>
        json(200, { itens: [estornoFalso({ alvo_tipo: alvo, alvo_id: ALVO_ID })], tem_mais: false }),
      [rota]: erroDaApi(404, 'NOT_FOUND'),
    })
    await abrirEstornos(falsa)

    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir o registro' }))

    expect(await screen.findByText(/^Não encontrado\. Volte/)).toBeOnTheScreen()
    expect(falsa.pedidos.some((p) => p.rota === rota)).toBe(true)
  })

  it('vazia mostra o texto do catálogo', async () => {
    await abrirEstornos(criarApi({ [ESTORNOS]: () => json(200, { itens: [], tem_mais: false }) }))

    expect(await screen.findByText('Nenhum estorno registrado.')).toBeOnTheScreen()
  })

  it('um 403 mostra o texto e reconsulta as ações gerais', async () => {
    const falsa = criarApi({ [ESTORNOS]: erroDaApi(403, 'PERMISSION_DENIED') })
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Saídas' }))
    const acoes = falsa.pedidos.filter((p) => p.rota === ACOES).length
    await fireEvent.press(await screen.findByRole('button', { name: 'Estornos registrados' }))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() =>
      expect(falsa.pedidos.filter((p) => p.rota === ACOES).length).toBeGreaterThan(acoes),
    )
  })
})
