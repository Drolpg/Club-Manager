import { InfiniteData, QueryClient } from '@tanstack/react-query'
import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import {
  aoAtualizarComentario,
  aoAtualizarComunicado,
  aoMudarComentarios,
  aoReagir,
  CHAVE_DO_FEED,
  CHAVE_DOS_DESPUBLICADOS,
  chaveDoDetalheDoComunicado,
  chaveDosComentariosDoComunicado,
  type PaginaDeComentarios,
  type PaginaDeComunicados,
  type PaginaDoFeed,
} from '@/comunicados/consultas'
import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDoFeed,
  comentarioDoComunicado,
  comunicadoDaLista,
  comunicadoFixado,
  detalheDoComunicado,
  ID_DO_COMENTARIO,
  ID_DO_COMUNICADO,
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

async function abrirFeed(falsa: ReturnType<typeof apiDoFeed>) {
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
  await screen.findByRole('header', { name: 'Feed' })
}

function pedidosDoFeed(falsa: ReturnType<typeof apiDoFeed>) {
  return falsa.pedidos.filter((p) => p.rota === LISTA_DO_FEED)
}

describe('lista do feed (RF-167, RF-096, RN-014, RNF-07)', () => {
  it('mostra os fixados só na primeira página e carrega mais pelo cursor dos demais', async () => {
    const fixadoExtraNaSegunda = comunicadoFixado({ id: 'fixado-extra', titulo: 'Não deveria repetir' })
    const segundo = comunicadoDaLista({ id: 'com-2', titulo: 'Balanço de novembro' })
    const falsa = apiDoFeed(['ver_feed'], {
      [LISTA_DO_FEED]: (pedido) =>
        new URL(pedido.url).searchParams.get('antes')
          ? json(200, { fixados: [fixadoExtraNaSegunda], itens: [segundo], tem_mais: false })
          : json(200, { fixados: [comunicadoFixado()], itens: [comunicadoDaLista()], tem_mais: true }),
    })
    await abrirFeed(falsa)

    expect(await screen.findByText('Fixados')).toBeOnTheScreen()
    expect(screen.getByText('Aviso fixado da diretoria')).toBeOnTheScreen()
    expect(screen.getByText('Assembleia de dezembro')).toBeOnTheScreen()
    expect(pedidosDoFeed(falsa)[0]?.parametros.get('limite')).toBe('20')

    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }))

    expect(await screen.findByText('Balanço de novembro')).toBeOnTheScreen()
    expect(pedidosDoFeed(falsa)[1]?.parametros.get('antes')).toBe(ID_DO_COMUNICADO)
    expect(screen.queryByText('Não deveria repetir')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('o item mostra título, tipo, autor, data, documentos, contagens e comentários', async () => {
    const item = comunicadoDaLista({
      tipo: 'PAUTA',
      titulo: 'Pauta da assembleia',
      texto: 'Primeiro ponto da ordem do dia.',
      publicado_em: '2026-12-10T19:05:00-03:00',
      editado: true,
      fixado: true,
      documentos: [
        { id: 'd-1', titulo: 'Estatuto vigente', tipo: 'DOCUMENTO', situacao: 'VIGENTE' },
        { id: 'd-2', titulo: 'Ata anterior', tipo: 'ATA', situacao: 'ARQUIVADO' },
      ],
      reacoes: {
        contagem: { CIENTE: 2, DE_ACORDO: 1, DUVIDA: 0, COMEMORACAO: 4 },
        minha: 'CIENTE',
      },
      total_de_comentarios: 1,
    })
    await abrirFeed(apiDoFeed(['ver_feed'], { [LISTA_DO_FEED]: paginaDoFeed([item], []) }))

    expect(await screen.findByText('Pauta da assembleia')).toBeOnTheScreen()
    expect(
      screen.getByText('Pauta · Carlos Autor · 10/12/2026 19:05 · editado · fixado'),
    ).toBeOnTheScreen()
    expect(screen.getByText('Primeiro ponto da ordem do dia.')).toBeOnTheScreen()
    expect(screen.getByText('Estatuto vigente')).toBeOnTheScreen()
    expect(screen.getByText('Ata anterior')).toBeOnTheScreen()
    expect(screen.getByText('Arquivado')).toBeOnTheScreen()
    expect(
      screen.getByText('Ciente 2 · De acordo 1 · Dúvida 0 · Comemoração 4'),
    ).toBeOnTheScreen()
    expect(screen.getByText('1 comentário')).toBeOnTheScreen()
  })

  it('texto com marcação e quebras de linha aparece como texto', async () => {
    const bruto = 'Primeira linha com <b>negrito?</b>\nSegunda linha literal'
    await abrirFeed(
      apiDoFeed(['ver_feed'], {
        [LISTA_DO_FEED]: paginaDoFeed([], [comunicadoDaLista({ texto: bruto })]),
      }),
    )

    expect(await screen.findByText(bruto)).toBeOnTheScreen()
    expect(screen.queryByText('Fixados')).toBeNull()
  })

  it('sem comunicados mostra a mensagem', async () => {
    await abrirFeed(apiDoFeed(['ver_feed']))

    expect(await screen.findByText('Nenhum comunicado publicado ainda.')).toBeOnTheScreen()
  })

  it('o toque abre o detalhe', async () => {
    await abrirFeed(
      apiDoFeed(['ver_feed'], { [LISTA_DO_FEED]: paginaDoFeed([], [comunicadoDaLista()]) }),
    )

    await fireEvent.press(await screen.findByTestId(`comunicado-${ID_DO_COMUNICADO}`))

    await waitFor(() => expect(screen.queryByTestId('feed-lista')).toBeNull())
  })

  it('a falha da primeira página mostra o erro', async () => {
    let falhar = true
    const falsa = apiDoFeed(['ver_feed'], {
      [LISTA_DO_FEED]: () =>
        falhar
          ? erroDaApi(500, 'ERRO_NO_FEED', 'O feed não carregou.')()
          : json(200, { fixados: [], itens: [comunicadoDaLista()], tem_mais: false }),
    })
    await abrirFeed(falsa)
    expect(await screen.findByText('O feed não carregou.')).toBeOnTheScreen()
    falhar = false

    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText('Assembleia de dezembro')).toBeOnTheScreen()
  })

  it('sincroniza o cache do detalhe, do feed, dos despublicados e dos comentários', () => {
    const cliente = new QueryClient()
    const inicial = comunicadoDaLista()
    const feedInicial: InfiniteData<PaginaDoFeed> = {
      pages: [{ fixados: [], itens: [inicial], tem_mais: false }],
      pageParams: [null],
    }
    const despubInicial: InfiniteData<PaginaDeComunicados> = {
      pages: [{ itens: [inicial], tem_mais: false }],
      pageParams: [null],
    }
    cliente.setQueryData(CHAVE_DO_FEED, feedInicial)
    cliente.setQueryData(CHAVE_DOS_DESPUBLICADOS, despubInicial)
    cliente.setQueryData(chaveDoDetalheDoComunicado(ID_DO_COMUNICADO), detalheDoComunicado())

    aoReagir(cliente, ID_DO_COMUNICADO, {
      contagem: { CIENTE: 3, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 },
      minha: 'CIENTE',
      quem: { CIENTE: [{ id: 'u1', nome: 'Ana' }], DE_ACORDO: [], DUVIDA: [], COMEMORACAO: [] },
    })
    const feedAposReacao = cliente.getQueryData<InfiniteData<PaginaDoFeed>>(CHAVE_DO_FEED)
    expect(feedAposReacao?.pages[0]?.itens[0]?.reacoes.contagem.CIENTE).toBe(3)
    expect(feedAposReacao?.pages[0]?.itens[0]?.reacoes.minha).toBe('CIENTE')

    const editado = detalheDoComunicado({ titulo: 'Título atualizado', editado: true })
    aoAtualizarComunicado(cliente, editado)
    expect(cliente.getQueryData(chaveDoDetalheDoComunicado(ID_DO_COMUNICADO))).toEqual(editado)
    expect(
      cliente.getQueryData<InfiniteData<PaginaDoFeed>>(CHAVE_DO_FEED)?.pages[0]?.itens[0]?.titulo,
    ).toBe('Título atualizado')
    expect(
      cliente.getQueryData<InfiniteData<PaginaDeComunicados>>(CHAVE_DOS_DESPUBLICADOS)?.pages[0]?.itens[0]
        ?.titulo,
    ).toBe('Título atualizado')

    const comInicial: InfiniteData<PaginaDeComentarios> = {
      pages: [{ itens: [comentarioDoComunicado()], tem_mais: false }],
      pageParams: [null],
    }
    cliente.setQueryData(chaveDosComentariosDoComunicado(ID_DO_COMUNICADO), comInicial)
    aoAtualizarComentario(
      cliente,
      ID_DO_COMUNICADO,
      comentarioDoComunicado({ id: ID_DO_COMENTARIO, texto: 'Editado.', editado: true }),
    )
    expect(
      cliente.getQueryData<InfiniteData<PaginaDeComentarios>>(
        chaveDosComentariosDoComunicado(ID_DO_COMUNICADO),
      )?.pages[0]?.itens[0]?.texto,
    ).toBe('Editado.')

    aoMudarComentarios(cliente, ID_DO_COMUNICADO)
    expect(cliente.getQueryState(CHAVE_DO_FEED)?.isInvalidated).toBe(true)
  })
})
