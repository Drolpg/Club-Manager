import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'

import { erroDaApi, json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  ACOES_DE_COMUNICACAO,
  apiDeDocumentos,
  documentoDaLista,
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

async function abrirArea(falsa: ReturnType<typeof apiDeDocumentos>) {
  await abrirApp(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))
  await screen.findByRole('header', { name: 'Documentos' })
}

describe('área de documentos (RF-167, ADR-026)', () => {
  it('mostra "Enviar documento" e "Registrar ata" só com o código de cada um', async () => {
    await abrirArea(apiDeDocumentos(['ver_documentos', 'enviar_documento']))

    expect(screen.getByRole('button', { name: 'Enviar documento' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Registrar ata' })).toBeNull()
  })

  it('com registrar_ata e sem enviar_documento, só "Registrar ata" aparece', async () => {
    await abrirArea(apiDeDocumentos(['ver_documentos', 'registrar_ata']))

    expect(screen.getByRole('button', { name: 'Registrar ata' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Enviar documento' })).toBeNull()
  })

  it('só com ver_documentos, a área não tem botões de envio', async () => {
    await abrirArea(apiDeDocumentos(['ver_documentos']))

    expect(screen.queryByTestId('documentos-enviar')).toBeNull()
    expect(screen.queryByTestId('documentos-ata')).toBeNull()
  })

  it('um 403 reconsulta as ações gerais e, sem ver_documentos, a área fecha e volta ao Início', async () => {
    let acoes = ['ver_documentos']
    let recusar = false
    const falsa = apiDeDocumentos([], {
      [ACOES_DE_COMUNICACAO]: () => json(200, { acoes }),
      [LISTA_DE_DOCUMENTOS]: () =>
        recusar
          ? erroDaApi(403, 'PERMISSION_DENIED')()
          : json(200, { itens: [documentoDaLista()], tem_mais: false }),
    })
    await abrirArea(falsa)
    expect(await screen.findByText('Estatuto do clube')).toBeOnTheScreen()
    const consultas = () => falsa.pedidos.filter((p) => p.rota === ACOES_DE_COMUNICACAO).length
    const antes = consultas()
    acoes = []
    recusar = true

    await act(async () => screen.getByTestId('documentos-lista').props.refreshControl.props.onRefresh())

    await waitFor(() => expect(consultas()).toBeGreaterThan(antes))
    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Documentos' })).toBeNull())
  })

  it('a área aberta direto, sem histórico, volta ao Início', async () => {
    const falsa = apiDeDocumentos(['ver_documentos'], { [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([]) })
    jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => falsa.fetch(entrada as Request))
    await renderRouter('./src/app', { initialUrl: '/documentos' })
    await screen.findByTestId('documentos-lista')

    await fireEvent.press(screen.getByTestId('documentos-voltar'))

    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
  })
})
