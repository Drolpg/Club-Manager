import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import {
  abrirAprovacoes,
  apiDasAprovacoes,
  FILA,
  itemDaLista,
  pedidosDe,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const DATA_CURTA = /\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}$/

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('pendências', () => {
  it('mostra a fila na ordem da API, com valor em reais, quanto espera e o total em análise', async () => {
    const antiga = itemDaLista({ resumo: 'Bolas de treino', valor: '1500.00' })
    const recente = itemDaLista({ resumo: 'Uniformes', valor: null, tipo_nome: 'Evento' })
    await abrirAprovacoes(apiDasAprovacoes({ [FILA]: () => json(200, [antiga, recente]) }))
    expect(await screen.findByText('2 em análise')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Aprovações' })).toBeOnTheScreen()
    expect(screen.getByRole('tab', { name: 'Pendências', selected: true })).toBeOnTheScreen()
    const itens = within(screen.getByTestId('aprovacoes-fila')).getAllByRole('button')
    expect(within(itens[0]!).getByText('Bolas de treino')).toBeOnTheScreen()
    expect(within(itens[0]!).getByText('R$ 1.500,00')).toBeOnTheScreen()
    expect(within(itens[0]!).getByText('Pedido de teste')).toBeOnTheScreen()
    expect(within(itens[0]!).getByText('Bruno Solicitante')).toBeOnTheScreen()
    expect(within(itens[0]!).getByText(/^Aguardando desde /)).toHaveTextContent(DATA_CURTA)
    expect(within(itens[1]!).getByText('Uniformes')).toBeOnTheScreen()
    expect(within(itens[1]!).queryByText(/^R\$/)).toBeNull()
  })

  it('fila vazia mostra que não há nada para decidir', async () => {
    await abrirAprovacoes(apiDasAprovacoes())
    expect(await screen.findByText('Nada para decidir agora.')).toBeOnTheScreen()
    expect(screen.getByText('0 em análise')).toBeOnTheScreen()
  })

  it('puxar para baixo consulta a fila de novo', async () => {
    const api = apiDasAprovacoes()
    await abrirAprovacoes(api)
    await screen.findByText('Nada para decidir agora.')
    const antes = pedidosDe(api, FILA).length
    const lista = screen.getByTestId('aprovacoes-fila')
    await act(async () => lista.props.refreshControl.props.onRefresh())
    await waitFor(() => expect(pedidosDe(api, FILA).length).toBe(antes + 1))
  })

  it('o toque num item abre o detalhe da solicitação', async () => {
    const item = itemDaLista({ resumo: 'Bolas de treino' })
    await abrirAprovacoes(apiDasAprovacoes({ [FILA]: () => json(200, [item]) }))
    await fireEvent.press(await screen.findByText('Bolas de treino'))
    expect(await screen.findByRole('header', { name: 'Solicitação' })).toBeOnTheScreen()
  })

  it('com a fila falhando, mostra o texto do código e tenta de novo', async () => {
    const api = apiDasAprovacoes({ [FILA]: () => json(500, { error: { code: 'X', message: 'Falhou.' } }) })
    await abrirAprovacoes(api)
    expect(await screen.findByText('Falhou.')).toBeOnTheScreen()
    api.rotas[FILA] = () => json(200, [])
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Nada para decidir agora.')).toBeOnTheScreen()
  })
})
