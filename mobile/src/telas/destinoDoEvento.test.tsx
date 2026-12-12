import { act, fireEvent, screen } from '@testing-library/react-native'

import { destinoDoItem } from '@/notificacoes/destino'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { apiDeEventos, ID_DO_EVENTO, rotasDoDetalheDoEvento } from '@/test/eventosFalsos'
import { limparNotificacoes, tocarNoAviso } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 12, 10, 0) }))

const AVISO_EVENTO = notificacao({
  titulo: 'Evento no calendário',
  item_tipo: 'evento',
  item_id: ID_DO_EVENTO,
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
  return apiDeEventos(['ver_eventos'], { ...caixaFalsa([AVISO_EVENTO]).rotas, ...rotasDoDetalheDoEvento() })
}

describe('destino do evento (RF-160)', () => {
  it('na caixa, tocar na notificação abre o evento e Voltar retorna à caixa', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await fireEvent.press(screen.getByRole('tab', { name: /^Notificações/ }))
    await fireEvent.press(await screen.findByText('Evento no calendário'))

    expect(await screen.findByRole('header', { name: 'Amistoso contra o Vila' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('o toque no push de evento abre o detalhe e Voltar retorna à caixa', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(AVISO_EVENTO.id))

    expect(await screen.findByRole('header', { name: 'Amistoso contra o Vila' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('leva evento ao detalhe pelo ponto único de destino', () => {
    expect(destinoDoItem('evento', ID_DO_EVENTO)).toEqual({
      pathname: '/evento/[id]',
      params: { id: ID_DO_EVENTO },
    })
  })
})
