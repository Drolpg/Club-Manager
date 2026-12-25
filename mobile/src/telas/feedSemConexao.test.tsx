import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  acoesDoFeed,
  apiDoFeed,
  COMENTAR,
  COMENTARIOS_DO_COMUNICADO,
  comentarioDoComunicado,
  comunicadoDaLista,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  documentoDoComunicado,
  FIXAR,
  ID_DO_COMENTARIO,
  ID_DO_COMUNICADO,
  LISTA_DO_FEED,
  PUBLICAR,
  REACAO,
  EDITAR,
  DESPUBLICAR,
  paginaDoFeed,
} from '@/test/comunicadosFalsos'
import {
  documentoDaLista,
  ID_DO_DOCUMENTO,
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
  apiDeDocumentos,
} from '@/test/documentosFalsos'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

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
  definirRede(true)
})

const FAIXA = 'Sem conexão. Você vê o que já foi carregado; as ações voltam com a conexão.'
const TODAS = acoesDoFeed('publicar_comunicado', 'ver_despublicados', 'ver_documentos')

const desabilitado = (testID: string) => screen.getByTestId(testID).props.accessibilityState?.disabled

function pedidosDe(falsa: ReturnType<typeof apiDoFeed>, rota: string) {
  return falsa.pedidos.filter((p) => p.rota === rota)
}

async function abrirEm(falsa: ReturnType<typeof apiDoFeed>, caminho: string, esperar: string) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(caminho as never))
  await screen.findByTestId(esperar)
}

function detalheCompleto(): Record<string, Responder> {
  return {
    [DETALHE_DO_COMUNICADO]: () =>
      json(
        200,
        detalheDoComunicado({
          acoes: ['editar_comunicado', 'despublicar', 'fixar', 'reagir', 'comentar'],
          documentos: [documentoDoComunicado({ id: ID_DO_DOCUMENTO })],
        }),
      ),
    [COMENTARIOS_DO_COMUNICADO]: () =>
      json(200, {
        itens: [
          comentarioDoComunicado({
            acoes: ['editar_comentario', 'ocultar_comentario', 'reexibir_comentario'],
          }),
        ],
        tem_mais: true,
      }),
    [DETALHE_DO_DOCUMENTO]: () => json(200, detalheDoDocumento()),
  }
}

describe('feed e comunicados sem conexão (RF-171)', () => {
  it('a lista carregada continua com Carregar mais bloqueado e a navegação livre', async () => {
    await abrirApp(
      apiDoFeed(TODAS, { [LISTA_DO_FEED]: paginaDoFeed([], [comunicadoDaLista()], true) }),
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    await screen.findByText('Assembleia de dezembro')
    await screen.findByTestId('feed-carregar-mais')

    await act(async () => definirRede(false))

    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(screen.getByText('Assembleia de dezembro')).toBeOnTheScreen()
    expect(desabilitado('feed-carregar-mais')).toBe(true)
    expect(desabilitado(`comunicado-${ID_DO_COMUNICADO}`)).toBeFalsy()
    expect(desabilitado('feed-publicar')).toBeFalsy()
    expect(desabilitado('feed-despublicados')).toBeFalsy()
  })

  it('no detalhe as reações, comentar e as ações ficam bloqueados, e a navegação livre', async () => {
    const falsa = apiDoFeed(TODAS, detalheCompleto())
    await abrirEm(falsa, `/comunicado/${ID_DO_COMUNICADO}`, 'detalhe-do-comunicado')
    await screen.findByText('Confirmo presença.')
    await fireEvent.changeText(screen.getByLabelText('Seu comentário'), 'Digitado antes')

    await act(async () => definirRede(false))

    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    for (const tipo of ['CIENTE', 'DE_ACORDO', 'DUVIDA', 'COMEMORACAO']) {
      expect(desabilitado(`comunicado-reacao-${tipo}`)).toBe(true)
    }
    expect(desabilitado('comunicado-comentar')).toBe(true)
    expect(desabilitado('comunicado-comentarios-mais')).toBe(true)
    expect(desabilitado('comunicado-acao-fixar')).toBe(true)
    expect(desabilitado(`comentario-${ID_DO_COMENTARIO}-ocultar`)).toBe(true)
    expect(desabilitado(`comentario-${ID_DO_COMENTARIO}-reexibir`)).toBe(true)
    expect(desabilitado('comunicado-acao-editar_comunicado')).toBeFalsy()
    expect(desabilitado('comunicado-acao-despublicar')).toBeFalsy()
    expect(desabilitado(`comentario-${ID_DO_COMENTARIO}-editar`)).toBeFalsy()
    expect(desabilitado(`comunicado-documento-${ID_DO_DOCUMENTO}`)).toBeFalsy()

    await fireEvent.press(screen.getByTestId('comunicado-acao-fixar'))
    await fireEvent.press(screen.getByTestId('comunicado-reacao-CIENTE'))
    await fireEvent.press(screen.getByTestId('comunicado-comentar'))
    for (const rota of [FIXAR, REACAO, COMENTAR]) expect(pedidosDe(falsa, rota)).toHaveLength(0)
    expect(screen.getByLabelText('Seu comentário').props.value).toBe('Digitado antes')

    await act(async () => definirRede(true))
    expect(await screen.findByText('Confirmo presença.')).toBeOnTheScreen()
    expect(desabilitado('comunicado-comentar')).toBeFalsy()
    expect(desabilitado('comunicado-reacao-CIENTE')).toBeFalsy()
  })

  it('os formulários bloqueiam o envio e mantêm o digitado', async () => {
    const falsa = apiDoFeed(TODAS, {
      ...detalheCompleto(),
      [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()], true),
      [PUBLICAR]: () => json(201, detalheDoComunicado()),
      [EDITAR]: () => json(200, detalheDoComunicado()),
      [DESPUBLICAR]: () => json(200, detalheDoComunicado()),
    })
    await abrirEm(falsa, '/comunicado/novo', 'publicar-comunicado')
    await screen.findByTestId('comunicado-documentos-mais')
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Reunião')

    await act(async () => definirRede(false))

    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado('comunicado-publicar')).toBe(true)
    expect(desabilitado('comunicado-documentos-mais')).toBe(true)
    expect(screen.getByLabelText('Título').props.value).toBe('Reunião')
    await fireEvent.press(screen.getByTestId('comunicado-publicar'))
    expect(pedidosDe(falsa, PUBLICAR)).toHaveLength(0)

    await act(async () => definirRede(true))
    await act(async () => router.dismissTo(`/comunicado/${ID_DO_COMUNICADO}` as never))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    await screen.findByTestId('detalhe-do-comunicado')
    await fireEvent.press(screen.getByTestId('comunicado-acao-despublicar'))
    await fireEvent.changeText(screen.getByLabelText('Motivo'), 'Erro')
    await act(async () => definirRede(false))

    expect(desabilitado('comunicado-confirmar-despublicar')).toBe(true)
    expect(screen.getByLabelText('Motivo').props.value).toBe('Erro')
    await fireEvent.press(screen.getByTestId('comunicado-confirmar-despublicar'))
    expect(pedidosDe(falsa, DESPUBLICAR)).toHaveLength(0)

    await act(async () => definirRede(true))
    await fireEvent.press(screen.getByTestId('comunicado-fechar-despublicar'))
    await fireEvent.press(screen.getByTestId('comunicado-acao-editar_comunicado'))
    await screen.findByTestId('editar-comunicado')
    await act(async () => definirRede(false))

    expect(desabilitado('comunicado-salvar-edicao')).toBe(true)
    await fireEvent.press(screen.getByTestId('comunicado-salvar-edicao'))
    expect(pedidosDe(falsa, EDITAR)).toHaveLength(0)
  })

  it('o título de Comunicados que indexam continua livre sem conexão', async () => {
    const falsa = apiDeDocumentos(['ver_documentos', 'ver_feed'], {
      [DETALHE_DO_DOCUMENTO]: () =>
        json(200, detalheDoDocumento({ comunicados: [{ id: ID_DO_COMUNICADO, titulo: 'Assembleia' }] })),
    })
    await abrirEm(falsa, `/documento/${ID_DO_DOCUMENTO}`, 'detalhe-do-documento')

    await act(async () => definirRede(false))

    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(desabilitado(`documento-comunicado-${ID_DO_COMUNICADO}`)).toBeFalsy()
  })
})
