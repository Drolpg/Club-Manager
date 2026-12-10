import { act, fireEvent, screen } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes, tocarNoAviso } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ID_COBRANCA = '0190e000-0000-7000-8000-000000000077'
const AVISO_COBRANCA = notificacao({
  titulo: 'Nova cobrança emitida',
  item_tipo: 'cobranca',
  item_id: ID_COBRANCA,
})

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function criarApi() {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...caixaFalsa([AVISO_COBRANCA]).rotas,
      [`GET /api/v1/financeiro/cobrancas/${ID_COBRANCA}/`]: () =>
        json(200, detalheDaCobranca({ id: ID_COBRANCA, descricao: 'Mensalidade de janeiro' })),
      [`GET /api/v1/financeiro/cobrancas/${ID_COBRANCA}/historico/`]: () => json(200, []),
    }),
  )
}

describe('destino de notificação para cobrança', () => {
  it(
    'na caixa, tocar na notificação de cobrança marca como lida, abre o detalhe e Voltar retorna à caixa',
    async () => {
    const falsa = criarApi()
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await fireEvent.press(screen.getByRole('tab', { name: /^Notificações/ }))
    await fireEvent.press(await screen.findByText('Nova cobrança emitida'))

    expect(await screen.findByRole('header', { name: 'Mensalidade de janeiro' })).toBeOnTheScreen()
    expect(falsa.pedidos.some((p) => p.rota === `POST /api/v1/notificacoes/${AVISO_COBRANCA.id}/ler/`)).toBe(
      true,
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('o toque no push de cobrança abre o detalhe e Voltar retorna à caixa', async () => {
    const falsa = criarApi()
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(AVISO_COBRANCA.id))

    expect(await screen.findByRole('header', { name: 'Mensalidade de janeiro' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })
})
