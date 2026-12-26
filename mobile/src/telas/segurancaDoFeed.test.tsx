import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { arquivosEnvioEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  acoesDoFeed,
  apiDoFeed,
  COMENTAR,
  COMENTARIOS_DO_COMUNICADO,
  comentarioDoComunicado,
  comunicadoDaLista,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  ID_DO_COMUNICADO,
  LISTA_DO_FEED,
  paginaDoFeed,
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
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-00000000cccc' }))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const BRUTO = 'Linha com <b>negrito?</b> e <script>alert(1)</script>\nSegunda linha'
const COMENTARIO_BRUTO = 'Comentário com <i>itálico?</i>\nSegunda linha do comentário'
const MOTIVO_BRUTO = 'Motivo com <b>marcação</b>'

function api(extras: Parameters<typeof apiDoFeed>[1] = {}) {
  return apiDoFeed(acoesDoFeed(), {
    [LISTA_DO_FEED]: paginaDoFeed([], [comunicadoDaLista({ titulo: 'Título <b>x</b>', texto: BRUTO })]),
    [DETALHE_DO_COMUNICADO]: () =>
      json(
        200,
        detalheDoComunicado({
          titulo: 'Título <b>x</b>',
          texto: BRUTO,
          situacao: 'DESPUBLICADO',
          despublicado: {
            em: '2026-12-11T09:00:00-03:00',
            por: { id: 'u-9', nome: 'Gabriela <b>Gerente</b>' },
            motivo: MOTIVO_BRUTO,
          },
          acoes: ['reagir', 'comentar'],
        }),
      ),
    [COMENTARIOS_DO_COMUNICADO]: () =>
      json(200, { itens: [comentarioDoComunicado({ texto: COMENTARIO_BRUTO })], tem_mais: false }),
    [REACAO]: respostaDeReacao({ CIENTE: 1 }, 'CIENTE'),
    [COMENTAR]: () => json(201, comentarioDoComunicado({ id: 'novo-2', texto: 'Segredo do comentário' })),
    ...extras,
  })
}

function espiarRegistros() {
  return [
    jest.spyOn(console, 'log').mockImplementation(() => undefined),
    jest.spyOn(console, 'info').mockImplementation(() => undefined),
    jest.spyOn(console, 'warn').mockImplementation(() => undefined),
    jest.spyOn(console, 'error').mockImplementation(() => undefined),
  ]
}

describe('segurança do feed e dos comunicados (RNF-07, RNF-17, ADR-025)', () => {
  it('texto com marcação só como texto, na lista, no detalhe, no comentário e no motivo', async () => {
    await abrirApp(api())
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))

    const naLista = await screen.findByText(BRUTO)
    expect(naLista.props.children).toBe(BRUTO)
    expect(screen.getByText('Título <b>x</b>')).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId(`comunicado-${ID_DO_COMUNICADO}`))
    await screen.findByTestId('detalhe-do-comunicado')

    expect((await screen.findByTestId('comunicado-texto')).props.children).toBe(BRUTO)
    expect(screen.getByTestId('comunicado-despublicado').props.children).toBe(
      'Despublicado por Gabriela <b>Gerente</b>: Motivo com <b>marcação</b>',
    )
    expect((await screen.findByText(COMENTARIO_BRUTO)).props.children).toBe(COMENTARIO_BRUTO)
    expect(screen.queryAllByRole('link')).toHaveLength(0)
  })

  it('todo pedido da comunicação leva o token e no-store, e nada vai para o log', async () => {
    const registros = espiarRegistros()
    const falsa = api()
    await abrirApp(falsa)
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    await fireEvent.press(await screen.findByTestId(`comunicado-${ID_DO_COMUNICADO}`))
    await screen.findByText(COMENTARIO_BRUTO)
    await fireEvent.press(screen.getByTestId('comunicado-reacao-CIENTE'))
    await fireEvent.changeText(screen.getByLabelText('Seu comentário'), 'Segredo do comentário')
    await fireEvent.press(screen.getByRole('button', { name: 'Comentar' }))
    await waitFor(() => expect(falsa.pedidos.some((p) => p.rota === COMENTAR)).toBe(true))

    const pedidos = falsa.fetch.mock.calls
      .map(([pedido]) => pedido)
      .filter((pedido) => new URL(pedido.url).pathname.includes('/comunicacao/comunicados'))
    expect(pedidos.length).toBeGreaterThanOrEqual(5)
    for (const pedido of pedidos) {
      expect(pedido.headers.get('Authorization')).toBe('Bearer cma_guardado')
      expect(pedido.headers.get('Cache-Control')).toBe('no-store')
    }
    const texto = JSON.stringify(registros.flatMap((registro) => registro.mock.calls))
    for (const segredo of [
      'cma_guardado',
      'Título',
      'Linha com',
      'Segredo do comentário',
      'itálico',
      'Gabriela',
      'Carlos Autor',
      'Bia Diretora',
    ]) {
      expect(texto).not.toContain(segredo)
    }
  })

  it('nenhum arquivo é gravado pela feature', async () => {
    await abrirApp(api())
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    await fireEvent.press(await screen.findByTestId(`comunicado-${ID_DO_COMUNICADO}`))
    await screen.findByText(COMENTARIO_BRUTO)
    await fireEvent.press(screen.getByTestId('comunicado-reacao-CIENTE'))
    await act(async () => router.push('/comunicado/novo' as never))
    await screen.findByTestId('publicar-comunicado')
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Algum título')

    expect(arquivosEnvioEstado.gravados.size).toBe(0)
    expect(arquivosEnvioEstado.visualizados).toHaveLength(0)
  })
})
