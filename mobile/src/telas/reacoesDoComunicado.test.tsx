import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDoFeed,
  comunicadoDaLista,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  ID_DO_COMUNICADO,
  LISTA_DO_FEED,
  paginaDoFeed,
  PESSOA_BIA,
  PESSOA_DIOGO,
  REACAO,
  respostaDeReacao,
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

type Falsa = ReturnType<typeof apiDoFeed>

async function abrirDetalhe(falsa: Falsa) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/comunicado/${ID_DO_COMUNICADO}`))
  await screen.findByTestId('detalhe-do-comunicado')
}

function pedidosDeReacao(falsa: Falsa) {
  return falsa.pedidos.filter((pedido) => pedido.rota === REACAO)
}

describe('reações do comunicado (RF-167, RF-096)', () => {
  it('com reagir há um botão por tipo com a contagem e a reação marcada', async () => {
    await abrirDetalhe(
      apiDoFeed(['ver_feed'], {
        [DETALHE_DO_COMUNICADO]: () =>
          json(
            200,
            detalheDoComunicado({
              reacoes: {
                contagem: { CIENTE: 2, DE_ACORDO: 1, DUVIDA: 0, COMEMORACAO: 4 },
                minha: 'DE_ACORDO',
              },
            }),
          ),
      }),
    )

    const tipos = screen.getAllByTestId(/^comunicado-reacao-[A-Z_]+$/).map((botao) => botao.props.testID)
    expect(tipos).toEqual([
      'comunicado-reacao-CIENTE',
      'comunicado-reacao-DE_ACORDO',
      'comunicado-reacao-DUVIDA',
      'comunicado-reacao-COMEMORACAO',
    ])
    expect(screen.getByRole('button', { name: 'Ciente 2', selected: false })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'De acordo 1', selected: true })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Dúvida 0', selected: false })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Comemoração 4', selected: false })).toBeOnTheScreen()
  })

  it('sem reagir só as contagens, sem botão', async () => {
    await abrirDetalhe(
      apiDoFeed(['ver_feed'], {
        [DETALHE_DO_COMUNICADO]: () =>
          json(
            200,
            detalheDoComunicado({
              acoes: [],
              reacoes: { contagem: { CIENTE: 3, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 1 }, minha: null },
            }),
          ),
      }),
    )

    expect(screen.getByText('Ciente 3')).toBeOnTheScreen()
    expect(screen.getByText('Comemoração 1')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: /^Ciente/ })).toBeNull()
    expect(screen.queryAllByTestId(/^comunicado-reacao-[A-Z_]+$/)).toHaveLength(0)
  })

  it('tocar envia o tipo, inclusive o já marcado, e a resposta atualiza a tela', async () => {
    let resposta = respostaDeReacao({ CIENTE: 1 }, 'CIENTE', { CIENTE: [PESSOA_BIA] })
    const falsa = apiDoFeed(['ver_feed'], {
      [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado()),
      [REACAO]: (pedido) => resposta(pedido),
    })
    await abrirDetalhe(falsa)

    await fireEvent.press(screen.getByRole('button', { name: 'Ciente 0' }))

    expect(await screen.findByRole('button', { name: 'Ciente 1', selected: true })).toBeOnTheScreen()
    expect(pedidosDeReacao(falsa).map((pedido) => pedido.corpo)).toEqual([{ tipo: 'CIENTE' }])

    resposta = respostaDeReacao({}, null, {})
    await fireEvent.press(screen.getByRole('button', { name: 'Ciente 1' }))

    expect(await screen.findByRole('button', { name: 'Ciente 0', selected: false })).toBeOnTheScreen()
    expect(pedidosDeReacao(falsa).map((pedido) => pedido.corpo)).toEqual([
      { tipo: 'CIENTE' },
      { tipo: 'CIENTE' },
    ])
  })

  it('trocar de reação envia o novo tipo e a marcação segue a resposta', async () => {
    const falsa = apiDoFeed(['ver_feed'], {
      [DETALHE_DO_COMUNICADO]: () =>
        json(
          200,
          detalheDoComunicado({
            reacoes: { contagem: { CIENTE: 1, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 }, minha: 'CIENTE' },
          }),
        ),
      [REACAO]: respostaDeReacao({ DE_ACORDO: 1 }, 'DE_ACORDO'),
    })
    await abrirDetalhe(falsa)

    await fireEvent.press(screen.getByRole('button', { name: 'De acordo 0' }))

    expect(await screen.findByRole('button', { name: 'De acordo 1', selected: true })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Ciente 0', selected: false })).toBeOnTheScreen()
    expect(pedidosDeReacao(falsa).map((pedido) => pedido.corpo)).toEqual([{ tipo: 'DE_ACORDO' }])
  })

  it('o feed mostra a contagem nova ao voltar', async () => {
    const falsa = apiDoFeed(['ver_feed'], {
      [LISTA_DO_FEED]: paginaDoFeed([], [comunicadoDaLista()]),
      [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado()),
      [REACAO]: respostaDeReacao({ CIENTE: 1 }, 'CIENTE'),
    })
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    expect(
      await screen.findByText('Ciente 0 · De acordo 0 · Dúvida 0 · Comemoração 0'),
    ).toBeOnTheScreen()

    await fireEvent.press(await screen.findByTestId(`comunicado-${ID_DO_COMUNICADO}`))
    await fireEvent.press(await screen.findByRole('button', { name: 'Ciente 0' }))
    await screen.findByRole('button', { name: 'Ciente 1', selected: true })
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))

    expect(
      await screen.findByText('Ciente 1 · De acordo 0 · Dúvida 0 · Comemoração 0'),
    ).toBeOnTheScreen()
  })

  it('Quem reagiu mostra uma linha por tipo com os nomes da API', async () => {
    await abrirDetalhe(
      apiDoFeed(['ver_feed'], {
        [DETALHE_DO_COMUNICADO]: () =>
          json(
            200,
            detalheDoComunicado({
              reacoes: {
                contagem: { CIENTE: 2, DE_ACORDO: 0, DUVIDA: 1, COMEMORACAO: 0 },
                minha: null,
                quem: {
                  CIENTE: [PESSOA_BIA, PESSOA_DIOGO],
                  DE_ACORDO: [],
                  DUVIDA: [PESSOA_DIOGO],
                  COMEMORACAO: [],
                },
              },
            }),
          ),
      }),
    )
    const secao = within(screen.getByTestId('comunicado-quem-reagiu'))

    expect(screen.getByRole('header', { name: 'Quem reagiu' })).toBeOnTheScreen()
    expect(secao.getByText('Ciente: Bia Diretora, Diogo Tesoureiro')).toBeOnTheScreen()
    expect(secao.getByText('Dúvida: Diogo Tesoureiro')).toBeOnTheScreen()
    expect(secao.queryByText(/^De acordo/)).toBeNull()
    expect(secao.queryByText(/^Comemoração/)).toBeNull()
  })

  it('sem reações a seção Quem reagiu não aparece', async () => {
    await abrirDetalhe(
      apiDoFeed(['ver_feed'], { [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado()) }),
    )

    expect(screen.queryByRole('header', { name: 'Quem reagiu' })).toBeNull()
    expect(screen.queryByTestId('comunicado-quem-reagiu')).toBeNull()
  })

  it('sem o campo quem a seção Quem reagiu não aparece', async () => {
    await abrirDetalhe(
      apiDoFeed(['ver_feed'], {
        [DETALHE_DO_COMUNICADO]: () =>
          json(
            200,
            detalheDoComunicado({
              reacoes: { contagem: { CIENTE: 1, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 }, minha: null },
            }),
          ),
      }),
    )

    expect(screen.queryByRole('header', { name: 'Quem reagiu' })).toBeNull()
  })

  it('SEM_REACAO mostra o texto do código e as contagens ficam como estavam', async () => {
    await abrirDetalhe(
      apiDoFeed(['ver_feed'], {
        [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado()),
        [REACAO]: erroDaApi(422, 'SEM_REACAO'),
      }),
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Ciente 0' }))

    expect(await screen.findByText('Você não tem uma reação neste comunicado.')).toBeOnTheScreen()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ciente 0' })).toBeOnTheScreen())
  })
})
