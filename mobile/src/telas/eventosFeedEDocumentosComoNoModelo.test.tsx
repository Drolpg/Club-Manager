import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router, type Href } from 'expo-router'
import { DeviceEventEmitter, StyleSheet } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDoFeed,
  comunicadoDaLista,
  DESPUBLICADOS,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  documentoDoComunicado,
  ID_DO_COMUNICADO,
  LISTA_DO_FEED,
  paginaDoFeed,
} from '@/test/comunicadosFalsos'
import {
  apiDeDocumentos,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
  documentoDaLista,
  ID_DO_DOCUMENTO,
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
} from '@/test/documentosFalsos'
import {
  apiDeEventos,
  DETALHE_DO_EVENTO,
  detalheDoEvento,
  eventoDaLista,
  ID_DO_EVENTO,
  LISTA_DE_EVENTOS,
  paginaDeEventos,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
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
  mockEscala = 1
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Elemento = { props: { style?: unknown } }
const estilo = (elemento: Elemento) =>
  StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>

type Api = Parameters<typeof abrirApp>[0]
async function abrir(api: Api, destino: Href) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino))
}

const DETALHES = [
  {
    nome: 'evento',
    destino: `/evento/${ID_DO_EVENTO}` as Href,
    rota: DETALHE_DO_EVENTO,
    api: (extras: Record<string, Responder>) =>
      apiDeEventos(['ver_eventos'], {
        ...rotasDoDetalheDoEvento(
          detalheDoEvento({ acoes: ['editar', 'vincular_orcamento', 'confirmar_realizacao', 'cancelar'] }),
        ),
        ...extras,
      }),
    resposta: () => json(200, detalheDoEvento()),
    destaque: 'destaque-do-evento',
    titulo: 'Amistoso contra o Vila',
    detalhe: 'Proposto por Paula Proponente',
    acoes: /^evento-acao-/,
    ordem: ['editar', 'vincular_orcamento', 'confirmar_realizacao', 'cancelar'],
    abre: 'evento-acao-cancelar',
    fecha: 'evento-fechar-cancelar',
  },
  {
    nome: 'comunicado',
    destino: `/comunicado/${ID_DO_COMUNICADO}` as Href,
    rota: DETALHE_DO_COMUNICADO,
    api: (extras: Record<string, Responder>) =>
      apiDoFeed(['ver_feed'], {
        [DETALHE_DO_COMUNICADO]: () =>
          json(
            200,
            detalheDoComunicado({
              titulo: 'Reunião geral',
              publicado_em: '2026-12-10T14:30:00-03:00',
              acoes: ['editar_comunicado', 'despublicar', 'fixar', 'comentar', 'reagir'],
              documentos: [documentoDoComunicado()],
            }),
          ),
        ...extras,
      }),
    resposta: () => json(200, detalheDoComunicado({ titulo: 'Reunião geral' })),
    destaque: 'destaque-do-comunicado',
    titulo: 'Reunião geral',
    detalhe: /Carlos Autor · 10\/12\/2026/,
    acoes: /^comunicado-acao-/,
    ordem: ['editar_comunicado', 'despublicar', 'fixar'],
    abre: 'comunicado-acao-despublicar',
    fecha: 'comunicado-fechar-despublicar',
  },
  {
    nome: 'documento',
    destino: `/documento/${ID_DO_DOCUMENTO}` as Href,
    rota: DETALHE_DO_DOCUMENTO,
    api: (extras: Record<string, Responder>) =>
      apiDeDocumentos(['ver_documentos'], {
        [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento({ acoes: ['nova_versao', 'arquivar'] })),
        ...extras,
      }),
    resposta: () => json(200, detalheDoDocumento()),
    destaque: 'documento-cabecalho',
    titulo: 'Estatuto do clube',
    detalhe: /enviado por Paula Proponente/,
    acoes: /^documento-acao-/,
    ordem: ['nova_versao', 'arquivar'],
    abre: 'documento-acao-nova_versao',
    fecha: 'documento-fechar-nova_versao',
  },
]

describe.each(DETALHES)('$nome aberto como a Solicitação (RF-166, RF-167, RF-098, RNF-21)', (tela) => {
  it('abre com o destaque: título e o que o situa', async () => {
    await abrir(tela.api({}), tela.destino)
    const destaque = within(await screen.findByTestId(tela.destaque))

    expect(destaque.getByRole('header', { name: tela.titulo })).toBeOnTheScreen()
    expect(destaque.getByText(tela.detalhe)).toBeOnTheScreen()
    expect(screen.getByText('‹ Voltar')).toBeOnTheScreen()
  })

  it('as ações da API ficam numa barra, na ordem dela, que some com o formulário aberto', async () => {
    await abrir(tela.api({}), tela.destino)
    await screen.findByTestId(tela.destaque)
    const rolagem = within(screen.getByTestId(`detalhe-do-${tela.nome}`))
    const ordem = () =>
      screen.getAllByTestId(tela.acoes).map((b) => String(b.props.testID).replace(tela.acoes, ''))

    expect(ordem()).toEqual(tela.ordem)
    expect(rolagem.queryAllByTestId(tela.acoes)).toHaveLength(0)

    await fireEvent.press(screen.getByTestId(tela.abre))
    expect(rolagem.queryAllByTestId(tela.acoes)).toHaveLength(tela.ordem.length)
    await fireEvent.press(await screen.findByTestId(tela.fecha))
    expect(rolagem.queryAllByTestId(tela.acoes)).toHaveLength(0)
  })

  it('com a letra a 200%, a barra desce para o conteúdo, uma ação por linha', async () => {
    mockEscala = 2
    await abrir(tela.api({}), tela.destino)
    await screen.findByTestId(tela.destaque)
    const rolagem = within(screen.getByTestId(`detalhe-do-${tela.nome}`))
    expect(rolagem.queryAllByTestId(tela.acoes)).toHaveLength(tela.ordem.length)
    for (const linha of screen.getAllByTestId('linha-de-acoes')) {
      expect(estilo(linha).flexDirection).toBe('column')
    }
  })

  it('anuncia o carregamento; em falha, "Tentar de novo" recupera', async () => {
    let falhar: () => void = () => undefined
    const api = tela.api({
      [tela.rota]: () =>
        new Promise((resolver) => {
          falhar = () => resolver(erroDaApi(500, 'INTERNAL_ERROR')() as Response)
        }),
    })
    await abrir(api, tela.destino)
    expect(await screen.findByLabelText('Carregando')).toBeOnTheScreen()
    await act(async () => falhar())
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    api.rotas[tela.rota] = tela.resposta
    await fireEvent.press(tentar)
    expect(await screen.findByRole('header', { name: tela.titulo })).toBeOnTheScreen()
  })
})

const LISTAS = [
  {
    nome: 'eventos',
    destino: '/eventos' as Href,
    api: () => apiDeEventos(['ver_eventos'], { [LISTA_DE_EVENTOS]: paginaDeEventos([eventoDaLista()]) }),
    item: `evento-${ID_DO_EVENTO}`,
    titulo: 'Amistoso contra o Vila',
  },
  {
    nome: 'documentos',
    destino: '/documentos' as Href,
    api: () =>
      apiDeDocumentos(['ver_documentos'], {
        [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()]),
      }),
    item: `documento-${ID_DO_DOCUMENTO}`,
    titulo: 'Estatuto do clube',
  },
  {
    nome: 'feed',
    destino: '/feed' as Href,
    api: () =>
      apiDoFeed(['ver_feed'], {
        [LISTA_DO_FEED]: paginaDoFeed([], [comunicadoDaLista({ titulo: 'Reunião geral' })]),
      }),
    item: `comunicado-${ID_DO_COMUNICADO}`,
    titulo: 'Reunião geral',
  },
  {
    nome: 'despublicados',
    destino: '/despublicados' as Href,
    api: () =>
      apiDoFeed(['ver_feed', 'ver_despublicados'], {
        [DESPUBLICADOS]: () =>
          json(200, { itens: [comunicadoDaLista({ titulo: 'Reunião geral' })], tem_mais: false }),
      }),
    item: `comunicado-${ID_DO_COMUNICADO}`,
    titulo: 'Reunião geral',
  },
]

describe.each(LISTAS)('$nome como em Aprovações (RF-166, RF-167, RNF-21)', (lista) => {
  it('cada item é um cartão, com o título em 16', async () => {
    await abrir(lista.api(), lista.destino)
    if (lista.nome === 'eventos') {
      await fireEvent.press(await screen.findByRole('tab', { name: 'Todos os eventos' }))
    }
    const item = await screen.findByTestId(lista.item)
    const cartao = item.children[0] as unknown as Elemento

    expect(estilo(cartao)).toMatchObject({ borderRadius: 22, padding: 20 })
    expect(estilo(within(item).getByText(lista.titulo)).fontSize).toBe(16)
  })
})

describe('campo aberto fora de um formulário de ação (RNF-21)', () => {
  it('com o teclado aberto, a barra sai de cima do comentário e volta depois', async () => {
    const [comunicado] = DETALHES.filter(({ nome }) => nome === 'comunicado')
    await abrir(comunicado!.api({}), comunicado!.destino)
    await screen.findByTestId('comunicado-campo-comentario')
    const rolagem = within(screen.getByTestId('detalhe-do-comunicado'))

    await act(async () => DeviceEventEmitter.emit('keyboardDidShow', {}))
    expect(rolagem.queryAllByTestId(/^comunicado-acao-/)).toHaveLength(3)
    await act(async () => DeviceEventEmitter.emit('keyboardDidHide', {}))
    expect(rolagem.queryAllByTestId(/^comunicado-acao-/)).toHaveLength(0)
  })
})
