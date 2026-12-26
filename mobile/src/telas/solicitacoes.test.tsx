import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import {
  abrirAprovacoes,
  apiDasAprovacoes,
  consultasDe,
  itemDaLista,
  LISTA,
  pedidosDe,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const CAMINHO = '/api/v1/aprovacoes/solicitacoes/'
const DATA_CURTA = /\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}$/

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirTodas(api: ReturnType<typeof apiDasAprovacoes>) {
  await abrirAprovacoes(api)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Todas' }))
}

function ultimaConsulta(api: ReturnType<typeof apiDasAprovacoes>) {
  return Object.fromEntries(consultasDe(api, CAMINHO).at(-1) ?? [])
}

describe('todas as solicitações', () => {
  it('pede 20 por vez e mostra a situação do catálogo, o solicitante e a última mudança', async () => {
    const item = itemDaLista({ resumo: 'Bolas de treino', situacao: 'CONTESTADA' })
    const api = apiDasAprovacoes({ [LISTA]: () => json(200, { itens: [item], tem_mais: false }) })
    await abrirTodas(api)
    const linha = await screen.findByTestId(`solicitacao-${item.id}`)
    expect(within(linha).getByText('Contestada')).toBeOnTheScreen()
    expect(within(linha).getByLabelText('Situação: Contestada')).toBeOnTheScreen()
    expect(within(linha).getByText('Bruno Solicitante')).toBeOnTheScreen()
    expect(within(linha).getByText(/^Atualizada em /)).toHaveTextContent(DATA_CURTA)
    expect(ultimaConsulta(api)).toEqual({ limite: '20' })
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('"Carregar mais" pede a página seguinte a partir da última recebida, enquanto houver mais', async () => {
    const primeira = [itemDaLista({ resumo: 'Primeira' }), itemDaLista({ resumo: 'Segunda' })]
    const segunda = [itemDaLista({ resumo: 'Terceira' })]
    const api = apiDasAprovacoes({
      [LISTA]: (pedido) =>
        new URL(pedido.url).searchParams.has('antes')
          ? json(200, { itens: segunda, tem_mais: false })
          : json(200, { itens: primeira, tem_mais: true }),
    })
    await abrirTodas(api)
    await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais' }))
    expect(await screen.findByText('Terceira')).toBeOnTheScreen()
    expect(ultimaConsulta(api)).toEqual({ limite: '20', antes: primeira[1]!.id })
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('cada filtro refaz a consulta do começo; o botão conta os ativos; limpar volta ao início', async () => {
    const api = apiDasAprovacoes()
    await abrirTodas(api)
    await screen.findByText('Nenhuma solicitação encontrada.')
    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }))
    await fireEvent.press(await screen.findByRole('radio', { name: 'Pedido de teste' }))
    await waitFor(() => expect(ultimaConsulta(api)).toEqual({ limite: '20', tipo: 'teste.pedido' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Recusada' }))
    await waitFor(() =>
      expect(ultimaConsulta(api)).toEqual({ limite: '20', tipo: 'teste.pedido', situacao: 'RECUSADA' }),
    )
    await fireEvent(screen.getByLabelText('Só as minhas'), 'valueChange', true)
    await waitFor(() =>
      expect(ultimaConsulta(api)).toEqual({
        limite: '20',
        tipo: 'teste.pedido',
        situacao: 'RECUSADA',
        minhas: 'true',
      }),
    )
    expect(screen.getByRole('button', { name: 'Filtros (3)' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Limpar filtros' }))
    await waitFor(() => expect(ultimaConsulta(api)).toEqual({ limite: '20' }))
    expect(screen.getByRole('button', { name: 'Filtros' })).toBeOnTheScreen()
  })

  it('lista vazia diz que nada foi encontrado; puxar para baixo consulta de novo', async () => {
    const api = apiDasAprovacoes()
    await abrirTodas(api)
    expect(await screen.findByText('Nenhuma solicitação encontrada.')).toBeOnTheScreen()
    const antes = pedidosDe(api, LISTA).length
    const lista = screen.getByTestId('aprovacoes-lista')
    await act(async () => lista.props.refreshControl.props.onRefresh())
    await waitFor(() => expect(pedidosDe(api, LISTA).length).toBe(antes + 1))
  })

  it('sem rede, "Carregar mais" fica bloqueado; com a rede de volta, libera', async () => {
    const api = apiDasAprovacoes({
      [LISTA]: () => json(200, { itens: [itemDaLista()], tem_mais: true }),
    })
    await abrirTodas(api)
    const botao = await screen.findByRole('button', { name: 'Carregar mais' })
    await act(async () => definirRede(false))
    expect(await screen.findByText(/^Sem conexão\./)).toBeOnTheScreen()
    expect(botao).toBeDisabled()
    await act(async () => definirRede(true))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Carregar mais' })).toBeEnabled())
  })
})
