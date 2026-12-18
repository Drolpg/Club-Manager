import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  acoesDoFeed,
  apiDoFeed,
  comentarioDoComunicado,
  COMENTARIOS_DO_COMUNICADO,
  comunicadoDaLista,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  documentoDoComunicado,
  ID_DO_COMENTARIO,
  ID_DO_COMUNICADO,
  LISTA_DO_FEED,
  paginaDoFeed,
} from '@/test/comunicadosFalsos'
import {
  documentoDaLista,
  ID_DO_DOCUMENTO,
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
} from '@/test/documentosFalsos'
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

type Elemento = {
  props: {
    style?: unknown
    accessibilityLabel?: unknown
    accessibilityRole?: unknown
    accessibilityState?: { selected?: boolean; checked?: boolean }
  }
}

function conferirAlvo(elemento: Elemento, papel?: string, minimo = 44) {
  const plano = StyleSheet.flatten(elemento.props.style as never) ?? {}
  expect(plano.minHeight).toBeGreaterThanOrEqual(minimo)
  expect(String(elemento.props.accessibilityLabel ?? '').length).toBeGreaterThan(0)
  expect(typeof elemento.props.accessibilityRole).toBe('string')
  if (papel) expect(elemento.props.accessibilityRole).toBe(papel)
}

const TODAS = acoesDoFeed('publicar_comunicado', 'ver_despublicados', 'ver_documentos')

async function abrirEm(falsa: ReturnType<typeof apiDoFeed>, caminho: string, esperar: string) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(caminho as never))
  await screen.findByTestId(esperar)
}

describe('acessibilidade do feed e dos comunicados (RNF-21)', () => {
  it('a área e os itens têm alvo, papel e rótulo, e o limite de linhas é só no corpo', async () => {
    await abrirApp(
      apiDoFeed(TODAS, {
        [LISTA_DO_FEED]: paginaDoFeed(
          [],
          [comunicadoDaLista({ titulo: 'Um título bem longo para a diretoria', texto: 'Corpo do aviso.' })],
          true,
        ),
      }),
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Feed' }))
    const item = await screen.findByTestId(`comunicado-${ID_DO_COMUNICADO}`)

    conferirAlvo(item, 'button')
    expect(String(item.props.accessibilityLabel)).toContain('Um título bem longo para a diretoria')
    conferirAlvo(screen.getByTestId('feed-voltar'), 'button')
    conferirAlvo(screen.getByTestId('feed-publicar'), 'button')
    conferirAlvo(screen.getByTestId('feed-despublicados'), 'button')
    conferirAlvo(await screen.findByTestId('feed-carregar-mais'), 'button')
    expect(screen.getByText('Um título bem longo para a diretoria').props.numberOfLines).toBeUndefined()
    expect(screen.getByText(/^Comunicado · Carlos Autor/).props.numberOfLines).toBeUndefined()
    expect(screen.getByText('Corpo do aviso.').props.numberOfLines).toBe(6)
  })

  it('o detalhe: reações com selected, documentos, ações e comentários têm alvo e rótulo', async () => {
    const falsa = apiDoFeed(TODAS, {
      [DETALHE_DO_COMUNICADO]: () =>
        json(
          200,
          detalheDoComunicado({
            acoes: ['editar_comunicado', 'despublicar', 'fixar', 'reagir', 'comentar'],
            documentos: [documentoDoComunicado({ id: ID_DO_DOCUMENTO })],
            reacoes: { contagem: { CIENTE: 1, DE_ACORDO: 0, DUVIDA: 0, COMEMORACAO: 0 }, minha: 'CIENTE' },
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
    })
    await abrirEm(falsa, `/comunicado/${ID_DO_COMUNICADO}`, 'detalhe-do-comunicado')
    await screen.findByText('Confirmo presença.')

    conferirAlvo(screen.getByTestId('comunicado-voltar'), 'button')
    conferirAlvo(screen.getByTestId(`comunicado-documento-${ID_DO_DOCUMENTO}`), 'button')
    for (const tipo of ['CIENTE', 'DE_ACORDO', 'DUVIDA', 'COMEMORACAO']) {
      conferirAlvo(screen.getByTestId(`comunicado-reacao-${tipo}`), 'button')
    }
    expect(screen.getByTestId('comunicado-reacao-CIENTE').props.accessibilityState.selected).toBe(true)
    expect(screen.getByTestId('comunicado-reacao-DUVIDA').props.accessibilityState.selected).toBe(false)
    for (const acao of ['editar_comunicado', 'despublicar', 'fixar']) {
      conferirAlvo(screen.getByTestId(`comunicado-acao-${acao}`), 'button')
    }
    for (const acao of ['editar', 'ocultar', 'reexibir']) {
      conferirAlvo(screen.getByTestId(`comentario-${ID_DO_COMENTARIO}-${acao}`), 'button')
    }
    conferirAlvo(screen.getByTestId('comunicado-comentarios-mais'), 'button')
    conferirAlvo(screen.getByTestId('comunicado-comentar'), 'button')
    const campo = screen.getByTestId('comunicado-campo-comentario')
    expect(StyleSheet.flatten(campo.props.style as never).minHeight).toBeGreaterThanOrEqual(44)
    expect(campo.props.accessibilityLabel).toBe('Seu comentário')
    expect(screen.getByRole('header', { name: 'Comentários' })).toBeOnTheScreen()
    expect(screen.getByText('Confirmo presença.').props.numberOfLines).toBeUndefined()
  })

  it('os formulários: tipo, documentos da aba como checkbox, campos e botões têm alvo e rótulo', async () => {
    const falsa = apiDoFeed(TODAS, {
      [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()], true),
    })
    await abrirEm(falsa, '/comunicado/novo', 'publicar-comunicado')
    const documento = await screen.findByTestId(`comunicado-documento-escolha-${ID_DO_DOCUMENTO}`)

    conferirAlvo(screen.getByTestId('comunicado-novo-voltar'), 'button')
    conferirAlvo(screen.getByTestId('comunicado-tipo-COMUNICADO'), 'radio')
    conferirAlvo(screen.getByTestId('comunicado-tipo-PAUTA'), 'radio')
    conferirAlvo(documento, 'checkbox')
    expect(documento.props.accessibilityState).toEqual({ checked: false })
    conferirAlvo(screen.getByTestId('comunicado-documentos-mais'), 'button')
    conferirAlvo(screen.getByTestId('comunicado-publicar'), 'button')
    for (const [id, rotulo] of [
      ['comunicado-campo-titulo', 'Título'],
      ['comunicado-campo-texto', 'Texto'],
    ] as const) {
      const campo = screen.getByTestId(id)
      expect(campo.props.accessibilityLabel).toBe(rotulo)
      expect(StyleSheet.flatten(campo.props.style as never).minHeight).toBeGreaterThanOrEqual(44)
    }
  })
})
