// O que se faz nas outras telas muda o painel: ele é consultado de novo quando o "Início" volta a aparecer,
// sem sumir da tela enquanto a resposta não chega (RF-168, ADR-025).
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPainel, doMes, PAINEL, painelCompleto, painelPorMes } from '@/test/painelFalso'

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
})

const ANTES = painelCompleto({ do_mes: doMes({ entradas: '111.00' }) })
const DEPOIS = painelCompleto({ do_mes: doMes({ entradas: '222.00' }) })

const contar = (api: ReturnType<typeof apiDoPainel>) =>
  api.pedidos.filter((pedido) => pedido.rota === PAINEL).length

// O renderRouter liga os temporizadores falsos: esperar é adiantá-los.
const escoar = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)))

async function abrir(api: ReturnType<typeof apiDoPainel>) {
  await abrirApp(api)
  expect(await screen.findByText('R$ 111,00')).toBeOnTheScreen()
  await escoar()
}

const irPara = (aba: string | RegExp) => fireEvent.press(screen.getByRole('tab', { name: aba }))

describe('painel ao voltar ao Início', () => {
  it('a abertura faz um pedido só; sair da aba não faz nenhum; voltar faz um e mostra o novo', async () => {
    const api = apiDoPainel(ANTES)
    await abrir(api)
    expect(contar(api)).toBe(1)

    await irPara('Financeiro')
    await escoar()
    expect(contar(api)).toBe(1)

    api.rotas[PAINEL] = () => json(200, DEPOIS)
    await irPara('Início')

    expect(await screen.findByText('R$ 222,00')).toBeOnTheScreen()
    await escoar()
    expect(contar(api)).toBe(2)
  })

  it('voltar de uma tela aberta sobre as abas também consulta', async () => {
    const api = apiDoPainel(ANTES)
    await abrir(api)
    await act(async () => router.push('/cobranca/nova' as never))
    await escoar()
    expect(contar(api)).toBe(1)

    api.rotas[PAINEL] = () => json(200, DEPOIS)
    await act(async () => router.back())

    expect(await screen.findByText('R$ 222,00')).toBeOnTheScreen()
    expect(contar(api)).toBe(2)
  })

  it('o painel continua na tela enquanto a resposta não chega e se ela falhar', async () => {
    const api = apiDoPainel(ANTES)
    await abrir(api)
    await irPara('Financeiro')
    let responder: (resposta: Response) => void = () => undefined
    api.rotas[PAINEL] = () => new Promise<Response>((resolver) => (responder = resolver))

    await irPara('Início')
    await waitFor(() => expect(contar(api)).toBe(2))
    expect(screen.getByText('R$ 111,00')).toBeOnTheScreen()

    await act(async () => responder(erroDaApi(500, 'ERRO_DE_TESTE', 'Falhou ao consultar.')()))
    expect(await screen.findByText(/Falhou ao consultar\./)).toBeOnTheScreen()
    expect(screen.getByText('R$ 111,00')).toBeOnTheScreen()
  })

  it('ao voltar, consulta o mês que estava escolhido', async () => {
    const novembro = painelCompleto({ mes: '2026-11', do_mes: doMes({ entradas: '11.00' }) })
    const meses = painelPorMes(ANTES, { '2026-11': novembro })
    const api = apiDoPainel(meses.responder as Responder)
    await abrir(api)
    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }))
    await screen.findByRole('header', { name: 'Novembro de 2026' })
    await escoar()
    expect(meses.pedidos).toEqual([null, '2026-11'])

    await irPara('Financeiro')
    await irPara('Início')

    await waitFor(() => expect(meses.pedidos).toEqual([null, '2026-11', '2026-11']))
    expect(screen.getByRole('header', { name: 'Novembro de 2026' })).toBeOnTheScreen()
  })
})
