// A API guarda uma versão a cada edição de evento e de comunicado: dois toques em "Salvar" antes de a tela se
// redesenhar mandam um pedido só.
import { act, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDoFeed,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  EDITAR as EDITAR_COMUNICADO,
  ID_DO_COMUNICADO,
} from '@/test/comunicadosFalsos'
import {
  apiDeEventos,
  detalheDoEvento,
  EDITAR as EDITAR_EVENTO,
  ID_DO_EVENTO,
  REFERENCIAS_DO_EVENTO,
  referenciasDoEvento,
  rotasDoDetalheDoEvento,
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

const evento = detalheDoEvento({ acoes: ['editar'] })
const comunicado = detalheDoComunicado({ acoes: ['editar_comunicado'] })

const EDICOES = [
  {
    nome: 'evento',
    rota: EDITAR_EVENTO,
    destino: `/evento/${ID_DO_EVENTO}/editar`,
    botao: 'editar-evento-salvar',
    aceita: () => json(200, evento),
    criarApi: (editar: Responder) =>
      apiDeEventos(['ver_eventos'], {
        ...rotasDoDetalheDoEvento(evento),
        [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
        [EDITAR_EVENTO]: editar,
      }),
  },
  {
    nome: 'comunicado',
    rota: EDITAR_COMUNICADO,
    destino: `/comunicado/${ID_DO_COMUNICADO}/editar`,
    botao: 'comunicado-salvar-edicao',
    aceita: () => json(200, comunicado),
    criarApi: (editar: Responder) =>
      apiDoFeed(['ver_feed'], {
        [DETALHE_DO_COMUNICADO]: () => json(200, comunicado),
        [EDITAR_COMUNICADO]: editar,
      }),
  },
]

/** Os dois toques saem antes de qualquer redesenho: o mesmo manipulador, chamado duas vezes seguidas. */
async function doisToques(testID: string) {
  const alvo = await screen.findByTestId(testID)
  expect(alvo).toBeEnabled()
  // O Pressable expõe no teste a configuração do toque, com o `onPress` que o dedo chamaria.
  const responde = alvo.props.onStartShouldSetResponder as {
    testOnly_pressabilityConfig: () => { onPress: () => void }
  }
  const tocar = responde.testOnly_pressabilityConfig().onPress
  await act(async () => {
    tocar()
    tocar()
  })
  await act(async () => void (await jest.advanceTimersByTimeAsync(50)))
}

describe.each(EDICOES)('editar $nome com dois toques seguidos', (edicao) => {
  const { rota, destino, botao, aceita, criarApi } = edicao

  async function abrir(editar: Responder) {
    const falsa = criarApi(editar)
    await abrirApp(falsa)
    await screen.findByText(/^Olá/)
    await act(async () => router.push(destino as never))
    return () => falsa.pedidos.filter((pedido) => pedido.rota === rota).length
  }

  it('manda um pedido só', async () => {
    const enviados = await abrir(aceita)

    await doisToques(botao)

    expect(enviados()).toBe(1)
  })

  it('depois de uma falha, deixa tentar de novo', async () => {
    const enviados = await abrir(erroDaApi(500, 'ERRO_DE_TESTE', 'Falhou ao salvar.'))
    await doisToques(botao)
    expect(await screen.findByText('Falhou ao salvar.')).toBeOnTheScreen()
    expect(enviados()).toBe(1)

    await doisToques(botao)

    await waitFor(() => expect(enviados()).toBe(2))
  })
})
