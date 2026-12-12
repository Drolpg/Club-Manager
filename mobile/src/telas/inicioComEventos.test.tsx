import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { ACOES_DE_EVENTOS, apiDeEventos } from '@/test/eventosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 12, 10, 0) }))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('seção "Clube" no Início (RF-166, ADR-026)', () => {
  it('mostra "Eventos" só quando a API devolve ver_eventos e abre a área', async () => {
    await abrirApp(apiDeEventos(['ver_eventos']))

    await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))

    expect(await screen.findByRole('header', { name: 'Eventos' })).toBeOnTheScreen()
    expect(screen.getByRole('tab', { name: 'Calendário' })).toBeOnTheScreen()
  })

  it('sem ações gerais de eventos, o Início fica como antes, sem a seção', async () => {
    const falsa = apiDeEventos([])
    await abrirApp(falsa)

    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    await waitFor(() => expect(falsa.pedidos.some((p) => p.rota === ACOES_DE_EVENTOS)).toBe(true))
    expect(screen.queryByTestId('inicio-clube')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Eventos' })).toBeNull()
  })
})
