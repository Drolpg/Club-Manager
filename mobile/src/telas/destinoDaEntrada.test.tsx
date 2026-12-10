import { act, fireEvent, screen } from '@testing-library/react-native'

import { destinoDoItem } from '@/notificacoes/destino'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { entradaFalsa, rotasDoDetalheDaEntrada } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes, tocarNoAviso } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ID_ENTRADA = '0190f000-0000-7000-8000-000000000301'
const AVISO_ENTRADA = notificacao({
  titulo: 'Entrada aguardando validação',
  item_tipo: 'entrada',
  item_id: ID_ENTRADA,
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
      ...caixaFalsa([AVISO_ENTRADA]).rotas,
      ...rotasDoDetalheDaEntrada(entradaFalsa({ id: ID_ENTRADA, origem: 'Patrocínio da padaria' })),
    }),
  )
}

describe('destino de notificação para entrada (RF-160)', () => {
  it('na caixa, tocar na notificação marca como lida, abre o detalhe e Voltar retorna à caixa', async () => {
    const falsa = criarApi()
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await fireEvent.press(screen.getByRole('tab', { name: /^Notificações/ }))
    await fireEvent.press(await screen.findByText('Entrada aguardando validação'))

    expect(await screen.findByRole('header', { name: 'Entrada' })).toBeOnTheScreen()
    expect(await screen.findByText('Patrocínio da padaria')).toBeOnTheScreen()
    expect(falsa.pedidos.some((p) => p.rota === `POST /api/v1/notificacoes/${AVISO_ENTRADA.id}/ler/`)).toBe(
      true,
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('o toque no push de entrada abre o detalhe e Voltar retorna à caixa', async () => {
    const falsa = criarApi()
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(AVISO_ENTRADA.id))

    expect(await screen.findByText('Patrocínio da padaria')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('leva entrada ao detalhe e não mapeia recorrência nem suspensão', () => {
    expect(destinoDoItem('entrada', ID_ENTRADA)).toEqual({
      pathname: '/entrada/[id]',
      params: { id: ID_ENTRADA },
    })
    expect(destinoDoItem('recorrencia', ID_ENTRADA)).toBeNull()
    expect(destinoDoItem('suspensao', ID_ENTRADA)).toBeNull()
  })
})
