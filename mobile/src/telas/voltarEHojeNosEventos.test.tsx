import { fireEvent, screen, within } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDeEventos,
  CALENDARIO,
  eventoDoCalendario,
  ID_DO_EVENTO,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
// O relógio do aparelho fica fixo em 20/12/2026: o selo "Hoje" não depende da data em que o teste roda.
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 20, 8, 0) }))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirDireto(caminho: string, falsa: ReturnType<typeof apiDeEventos>) {
  jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => falsa.fetch(entrada as Request))
  return renderRouter('./src/app', { initialUrl: caminho })
}

describe('Voltar sem histórico e o selo Hoje nos eventos (RF-166)', () => {
  it('o detalhe aberto direto, sem histórico, volta ao Início', async () => {
    await abrirDireto(`/evento/${ID_DO_EVENTO}`, apiDeEventos(['ver_eventos'], rotasDoDetalheDoEvento()))
    await screen.findByTestId('detalhe-do-evento')

    await fireEvent.press(screen.getByTestId('evento-voltar'))

    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
  })

  it('a área aberta direto, sem histórico, volta ao Início', async () => {
    await abrirDireto('/eventos', apiDeEventos(['ver_eventos']))
    await screen.findByTestId('eventos-opcoes')

    await fireEvent.press(screen.getByTestId('eventos-voltar'))

    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
  })

  it('marca "Hoje" só no dia do relógio do aparelho', async () => {
    await abrirApp(
      apiDeEventos(['ver_eventos'], {
        [CALENDARIO]: () =>
          json(200, [
            eventoDoCalendario({ id: 'a', titulo: 'Reunião', inicio: '2026-12-19T20:00:00-03:00' }),
            eventoDoCalendario({ id: 'b', titulo: 'Amistoso', inicio: '2026-12-20T19:30:00-03:00' }),
          ]),
      }),
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
    await screen.findByText('Amistoso')

    expect(within(screen.getByTestId('agenda-dia-2026-12-20')).getByText('Hoje')).toBeOnTheScreen()
    expect(within(screen.getByTestId('agenda-dia-2026-12-19')).queryByText('Hoje')).toBeNull()
  })
})
