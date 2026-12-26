import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { ACOES_DE_EVENTOS, apiDeEventos, CALENDARIO } from '@/test/eventosFalsos'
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

async function abrirArea(falsa: ReturnType<typeof apiDeEventos>) {
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
  await screen.findByRole('header', { name: 'Eventos' })
}

describe('área de eventos (RF-166, ADR-026)', () => {
  it('mostra "Propor evento" só com propor_evento e a barra com as duas opções', async () => {
    await abrirArea(apiDeEventos(['ver_eventos', 'propor_evento']))

    expect(screen.getByRole('button', { name: 'Propor evento' })).toBeOnTheScreen()
    const calendario = screen.getByRole('tab', { name: 'Calendário' })
    const todos = screen.getByRole('tab', { name: 'Todos os eventos' })
    expect(calendario.props.accessibilityState).toEqual({ selected: true })
    expect(todos.props.accessibilityState).toEqual({ selected: false })

    await fireEvent.press(todos)

    expect(screen.getByRole('tab', { name: 'Todos os eventos' }).props.accessibilityState).toEqual({
      selected: true,
    })
    expect(await screen.findByText('Nenhum evento encontrado.')).toBeOnTheScreen()
  })

  it('sem propor_evento, não há botão de propor', async () => {
    await abrirArea(apiDeEventos(['ver_eventos']))

    expect(screen.queryByRole('button', { name: 'Propor evento' })).toBeNull()
  })

  it('um 403 reconsulta as ações gerais e, sem ver_eventos, a área fecha e volta ao Início', async () => {
    let acoes = ['ver_eventos']
    let recusar = false
    const falsa = apiDeEventos([], {
      [ACOES_DE_EVENTOS]: () => json(200, { acoes }),
      [CALENDARIO]: () => (recusar ? erroDaApi(403, 'PERMISSION_DENIED')() : json(200, [])),
    })
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
    expect(await screen.findByText('Nenhum evento neste mês.')).toBeOnTheScreen()
    const consultas = () => falsa.pedidos.filter((p) => p.rota === ACOES_DE_EVENTOS).length
    const antes = consultas()
    acoes = []
    recusar = true

    await fireEvent.press(screen.getByRole('button', { name: 'Próximo mês' }))

    await waitFor(() => expect(consultas()).toBeGreaterThan(antes))
    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Eventos' })).toBeNull())
  })
})
