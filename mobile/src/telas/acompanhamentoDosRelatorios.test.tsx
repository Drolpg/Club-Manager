import { focusManager } from '@tanstack/react-query'
import { act, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirRelatorios,
  apiDosRelatorios,
  idDoPedido,
  naFila,
  paginaDePedidos,
  pedido,
  PEDIDOS,
} from '@/test/relatoriosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
  focusManager.setFocused(undefined)
})

async function passar(segundos: number) {
  for (let i = 0; i < segundos; i += 1) await act(() => jest.advanceTimersByTimeAsync(1000))
}

async function abrirComAndamento() {
  const api = apiDosRelatorios({ [PEDIDOS]: paginaDePedidos([naFila(1)]) })
  await abrirRelatorios(api)
  await screen.findByTestId(`pedido-${idDoPedido(1)}`)
  const consultas = () => api.pedidos.filter((feito) => feito.rota === PEDIDOS).length
  return { api, consultas }
}

describe('acompanhamento dos pedidos (RF-168)', () => {
  it('com pedido em andamento consulta a cada 3 s e para quando não há mais nenhum', async () => {
    const { api, consultas } = await abrirComAndamento()
    const antes = consultas()
    await passar(9)
    expect(consultas()).toBe(antes + 3)

    api.rotas[PEDIDOS] = paginaDePedidos([pedido(1)])
    await passar(3)
    expect(await screen.findByText('Pronto')).toBeOnTheScreen()
    const aoFicarPronto = consultas()
    await passar(9)
    expect(consultas()).toBe(aoFicarPronto)
  })

  it('sem pedido em andamento não consulta de tempos em tempos', async () => {
    const api = apiDosRelatorios({ [PEDIDOS]: paginaDePedidos([pedido(1)]) })
    await abrirRelatorios(api)
    await screen.findByTestId(`pedido-${idDoPedido(1)}`)
    const antes = api.pedidos.length

    await passar(9)

    expect(api.pedidos).toHaveLength(antes)
  })

  it('para com o app em segundo plano e consulta ao voltar', async () => {
    const { consultas } = await abrirComAndamento()
    await act(async () => focusManager.setFocused(false))
    const antes = consultas()
    await passar(9)
    expect(consultas()).toBe(antes)

    await act(async () => focusManager.setFocused(true))
    await passar(1)
    expect(consultas()).toBeGreaterThan(antes)
  })

  it('para quando outra tela fica por cima', async () => {
    const { consultas } = await abrirComAndamento()
    await act(async () => router.push('/perfil'))
    await passar(1)
    const antes = consultas()

    await passar(9)

    expect(consultas()).toBe(antes)
  })

  it('para sem rede e consulta quando ela volta', async () => {
    const { consultas } = await abrirComAndamento()
    await act(async () => definirRede(false))
    const antes = consultas()
    await passar(9)
    expect(consultas()).toBe(antes)
    expect(screen.getByTestId(`pedido-${idDoPedido(1)}`)).toBeOnTheScreen()

    await act(async () => definirRede(true))
    await passar(1)
    expect(consultas()).toBeGreaterThan(antes)
  })
})
