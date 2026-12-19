import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  apiDoPainel,
  comAcoes,
  painelCompleto,
  ACOES_DE_APROVACOES,
  ACOES_DE_COMUNICACAO,
  ACOES_DE_EVENTOS,
  ACOES_DO_FINANCEIRO,
  PAINEL,
} from '@/test/painelFalso'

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

describe('erro ao carregar o painel (RF-168)', () => {
  it('só o bloco mostra o erro, e "Tentar de novo" consulta de novo', async () => {
    const api = apiDoPainel(erroDaApi(500, 'ERRO_INTERNO', 'Falhou no servidor.'), {
      [ACOES_DE_EVENTOS]: comAcoes('ver_eventos'),
    })
    await abrirApp(api)

    expect(
      await screen.findByText('Não foi possível carregar o painel: Falhou no servidor.'),
    ).toBeOnTheScreen()
    expect(screen.getByText('Olá, Ana Diretora.')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Clube' })).toBeOnTheScreen()

    api.rotas[PAINEL] = () => json(200, painelCompleto())
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByRole('header', { name: 'Dezembro de 2026' })).toBeOnTheScreen()
    expect(screen.queryByText(/Não foi possível/)).toBeNull()
  })

  it('um 403 mostra a mensagem e reconsulta as ações gerais', async () => {
    const api = apiDoPainel()
    const contar = (rota: string) => api.pedidos.filter((pedido) => pedido.rota === rota).length
    const rotas = [ACOES_DE_APROVACOES, ACOES_DO_FINANCEIRO, ACOES_DE_EVENTOS, ACOES_DE_COMUNICACAO]
    await abrirApp(api)
    await screen.findByRole('header', { name: 'Dezembro de 2026' })
    await waitFor(() => expect(rotas.map(contar).every((vezes) => vezes > 0)).toBe(true))
    const antes = rotas.map(contar)

    api.rotas[PAINEL] = erroDaApi(403, 'PERMISSION_DENIED')
    await act(async () => screen.getByTestId('inicio-rolagem').props.refreshControl.props.onRefresh())

    expect(
      await screen.findByText(
        'Não foi possível carregar o painel: Você não tem permissão para fazer isso.',
      ),
    ).toBeOnTheScreen()
    for (const [indice, rota] of rotas.entries()) {
      await waitFor(() => expect(contar(rota)).toBeGreaterThan(antes[indice] ?? 0))
    }
  })
})
