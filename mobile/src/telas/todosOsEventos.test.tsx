import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDeEventos,
  eventoDaLista,
  ID_DA_FESTA,
  LISTA_DE_EVENTOS,
  paginaDeEventos,
} from '@/test/eventosFalsos'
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

function parametrosDaLista(falsa: ReturnType<typeof apiDeEventos>): Record<string, string>[] {
  return falsa.pedidos
    .filter((p) => p.rota === LISTA_DE_EVENTOS)
    .map((p) => Object.fromEntries(p.parametros.entries()))
}

async function abrirTodos(falsa: ReturnType<typeof apiDeEventos>) {
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Todos os eventos' }))
}

describe('todos os eventos (RF-090)', () => {
  it('lista de 20 em 20 com a situação e carrega mais pelo cursor', async () => {
    const primeira = [
      eventoDaLista({ id: 'a1', titulo: 'Festa de fim de ano', situacao: 'EM_APROVACAO' }),
      eventoDaLista({ id: 'a2', titulo: 'Amistoso', situacao: 'RECUSADO' }),
    ]
    const falsa = apiDeEventos(['ver_eventos'], {
      [LISTA_DE_EVENTOS]: (pedido) =>
        new URL(pedido.url).searchParams.get('antes')
          ? paginaDeEventos([eventoDaLista({ id: 'a3', titulo: 'Reunião' })])(pedido)
          : paginaDeEventos(primeira, true)(pedido),
    })
    await abrirTodos(falsa)

    expect(await screen.findByText('Festa de fim de ano')).toBeOnTheScreen()
    expect(screen.getAllByText('12/12/2026 às 19:30 · Campo do bairro')).toHaveLength(2)
    expect(screen.getByText('Em aprovação')).toBeOnTheScreen()
    expect(screen.getByText('Recusado')).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }))

    expect(await screen.findByText('Reunião')).toBeOnTheScreen()
    expect(parametrosDaLista(falsa)).toEqual([{ limite: '20' }, { limite: '20', antes: 'a2' }])
  })

  it('filtra por situação, categoria e período, conta os filtros e recomeça a lista', async () => {
    const falsa = apiDeEventos(['ver_eventos'])
    await abrirTodos(falsa)
    expect(await screen.findByText('Nenhum evento encontrado.')).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }))
    await fireEvent.press(screen.getByTestId('eventos-filtro-situacao-CANCELADO'))
    await fireEvent.press(await screen.findByTestId(`eventos-filtro-categoria-${ID_DA_FESTA}`))
    await fireEvent.changeText(screen.getByTestId('eventos-filtro-de'), '01/12/2026')
    await fireEvent.changeText(screen.getByTestId('eventos-filtro-ate'), '31/12/2026')

    expect(await screen.findByRole('button', { name: 'Filtros (4)' })).toBeOnTheScreen()
    await waitFor(() =>
      expect(parametrosDaLista(falsa).at(-1)).toEqual({
        limite: '20',
        situacao: 'CANCELADO',
        categoria_id: ID_DA_FESTA,
        de: '2026-12-01',
        ate: '2026-12-31',
      }),
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Limpar filtros' }))

    expect(await screen.findByRole('button', { name: 'Filtros' })).toBeOnTheScreen()
    await waitFor(() => expect(parametrosDaLista(falsa).at(-1)).toEqual({ limite: '20' }))
  })
})
