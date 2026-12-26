import { fireEvent, screen, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { DETALHE_DO_COMUNICADO, detalheDoComunicado, ID_DO_COMUNICADO } from '@/test/comunicadosFalsos'
import {
  apiDeDocumentos,
  DETALHE_DO_DOCUMENTO,
  detalheDoDocumento,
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

async function abrirDocumento(comunicado: () => Response) {
  const falsa = apiDeDocumentos(['ver_documentos', 'ver_feed'], {
    [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()]),
    [DETALHE_DO_DOCUMENTO]: () =>
      json(
        200,
        detalheDoDocumento({
          comunicados: [{ id: ID_DO_COMUNICADO, titulo: 'Assembleia de dezembro' }],
        }),
      ),
    [DETALHE_DO_COMUNICADO]: comunicado,
  })
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
  await fireEvent.press(await screen.findByTestId(`documento-${ID_DO_DOCUMENTO}`))
  return within(await screen.findByTestId('detalhe-do-documento'))
}

describe('títulos que abrem o comunicado (RF-167, RNF-21)', () => {
  it('cada título abre o comunicado e o Voltar retorna ao documento', async () => {
    const tela = await abrirDocumento(() => json(200, detalheDoComunicado()))

    const titulo = tela.getByTestId(`documento-comunicado-${ID_DO_COMUNICADO}`)
    expect(titulo.props.accessibilityRole).toBe('button')
    expect(StyleSheet.flatten(titulo.props.style as never).minHeight).toBeGreaterThanOrEqual(44)
    await fireEvent.press(titulo)

    expect(await screen.findByTestId('detalhe-do-comunicado')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Assembleia de dezembro' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByTestId('detalhe-do-documento')).toBeOnTheScreen()
  })

  it('um comunicado recusado mostra "Não encontrado." e o Voltar retorna ao documento', async () => {
    const tela = await abrirDocumento(erroDaApi(404, 'NOT_FOUND'))

    await fireEvent.press(tela.getByTestId(`documento-comunicado-${ID_DO_COMUNICADO}`))

    expect(await screen.findByText(/^Não encontrado\. Volte/)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByTestId('detalhe-do-documento')).toBeOnTheScreen()
  })
})
