import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  ACOES_DE_COMUNICACAO,
  apiDoFeed,
  comunicadoDaLista,
  LISTA_DO_FEED,
  paginaDoFeed,
} from '@/test/comunicadosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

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

async function abrirArea(falsa: ReturnType<typeof apiDoFeed>) {
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
  await screen.findByRole('header', { name: 'Feed' })
}

describe('área do feed (RF-167, ADR-026)', () => {
  it('os botões de publicar e de despublicados seguem os códigos', async () => {
    await abrirArea(apiDoFeed(['ver_feed', 'publicar_comunicado']))

    expect(screen.getByRole('button', { name: 'Publicar comunicado' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Despublicados' })).toBeNull()
  })

  it('com ver_despublicados e sem publicar_comunicado, só Despublicados aparece', async () => {
    await abrirArea(apiDoFeed(['ver_feed', 'ver_despublicados']))

    expect(screen.getByRole('button', { name: 'Despublicados' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Publicar comunicado' })).toBeNull()
  })

  it('só com ver_feed, nenhum dos dois botões aparece', async () => {
    await abrirArea(apiDoFeed(['ver_feed']))

    expect(screen.queryByTestId('feed-publicar')).toBeNull()
    expect(screen.queryByTestId('feed-despublicados')).toBeNull()
  })

  it('um 403 reconsulta as ações gerais e, sem ver_feed, a área fecha para o Início', async () => {
    let acoes = ['ver_feed']
    let recusar = false
    const falsa = apiDoFeed([], {
      [ACOES_DE_COMUNICACAO]: () => json(200, { acoes }),
      [LISTA_DO_FEED]: () =>
        recusar
          ? erroDaApi(403, 'PERMISSION_DENIED')()
          : json(200, { fixados: [], itens: [comunicadoDaLista()], tem_mais: false }),
    })
    await abrirArea(falsa)
    expect(await screen.findByText('Assembleia de dezembro')).toBeOnTheScreen()
    const consultas = () => falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length
    const antes = consultas()
    acoes = []
    recusar = true

    await act(async () => screen.getByTestId('feed-lista').props.refreshControl.props.onRefresh())

    await waitFor(() => expect(consultas()).toBeGreaterThan(antes))
    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Feed' })).toBeNull())
  })

  it('aberta sem histórico, o Voltar leva ao Início', async () => {
    const falsa = apiDoFeed(['ver_feed'], { [LISTA_DO_FEED]: paginaDoFeed() })
    jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => falsa.fetch(entrada as Request))
    await renderRouter('./src/app', { initialUrl: '/feed' })
    await screen.findByTestId('feed-lista')

    await fireEvent.press(screen.getByTestId('feed-voltar'))

    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
  })
})
