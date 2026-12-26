import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { focusManager } from '@tanstack/react-query'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  ACOES_DE_APROVACOES,
  ACOES_DE_COMUNICACAO,
  ACOES_DE_EVENTOS,
  ACOES_DO_FINANCEIRO,
  apiDoPainel,
  comAcoes,
  painelCompleto,
} from '@/test/painelFalso'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const QUATRO_ROTAS = [
  ACOES_DE_APROVACOES,
  ACOES_DO_FINANCEIRO,
  ACOES_DE_EVENTOS,
  ACOES_DE_COMUNICACAO,
] as const

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
  focusManager.setFocused(undefined)
})

function criarApi() {
  return apiDoPainel(painelCompleto(), {
    [ACOES_DE_APROVACOES]: comAcoes('ver_solicitacoes'),
    [ACOES_DO_FINANCEIRO]: comAcoes('ver_cobrancas', 'ver_saidas', 'ver_lancamentos'),
    [ACOES_DE_EVENTOS]: comAcoes('ver_eventos'),
    [ACOES_DE_COMUNICACAO]: comAcoes('ver_documentos', 'ver_feed'),
    'GET /api/v1/aprovacoes/fila/': erroDaApi(403, 'PERMISSION_DENIED'),
    'GET /api/v1/aprovacoes/tipos/': () => json(200, []),
  })
}

const contar = (api: ReturnType<typeof criarApi>, rota: string) =>
  api.pedidos.filter((pedido) => pedido.rota === rota).length

describe('ações gerais no Início sem pedidos repetidos (ADR-026)', () => {
  it('faz exatamente um GET em cada rota de ações e continua reconsultando em foco, rede e 403', async () => {
    const api = criarApi()
    await abrirApp(api)

    expect(await screen.findByRole('header', { name: 'Dezembro de 2026' })).toBeOnTheScreen()
    expect(await screen.findByRole('button', { name: '4 na sua fila' })).toBeOnTheScreen()
    const prestacoes = /^Prestações de contas, 3 aguardando/
    expect(await screen.findByRole('button', { name: prestacoes })).toBeOnTheScreen()
    expect(await screen.findByTestId('atalho-eventos')).toBeOnTheScreen()
    expect(await screen.findByTestId('atalho-documentos')).toBeOnTheScreen()
    expect(await screen.findByTestId('atalho-feed')).toBeOnTheScreen()

    for (const rota of QUATRO_ROTAS) {
      expect(contar(api, rota)).toBe(1)
    }

    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    await waitFor(() => {
      for (const rota of QUATRO_ROTAS) expect(contar(api, rota)).toBe(2)
    })

    await act(async () => definirRede(false))
    await act(async () => definirRede(true))
    await waitFor(() => {
      for (const rota of QUATRO_ROTAS) expect(contar(api, rota)).toBe(3)
    })

    await fireEvent.press(await screen.findByRole('tab', { name: 'Aprovações' }))
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(contar(api, ACOES_DE_APROVACOES)).toBe(4))
  })
})
