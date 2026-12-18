import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { ACOES_DE_COMUNICACAO, apiDoFeed } from '@/test/comunicadosFalsos'
import { ACOES_DE_EVENTOS } from '@/test/eventosFalsos'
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

describe('entrada "Feed" na seção "Clube" do Início (RF-167, ADR-026)', () => {
  it('mostra Feed só com ver_feed, depois de Documentos', async () => {
    await abrirApp(
      apiDoFeed(['ver_documentos', 'ver_feed'], {
        [ACOES_DE_EVENTOS]: () => json(200, { acoes: ['ver_eventos'] }),
      }),
    )

    const botaoFeed = await screen.findByRole('button', { name: 'Feed' })
    const botoes = screen.getAllByTestId(/^inicio-(eventos|documentos|feed)$/).map((b) => b.props.testID)
    expect(botoes).toEqual(['inicio-eventos', 'inicio-documentos', 'inicio-feed'])

    await fireEvent.press(botaoFeed)

    expect(await screen.findByRole('header', { name: 'Feed' })).toBeOnTheScreen()
  })

  it('sem ver_feed, o botão não aparece, mesmo com outros códigos da comunicação', async () => {
    await abrirApp(apiDoFeed(['ver_documentos', 'publicar_comunicado', 'ver_despublicados']))

    expect(await screen.findByRole('button', { name: 'Documentos' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Feed' })).toBeNull()
  })

  it('sem ações de nenhuma área, a seção não aparece', async () => {
    const falsa = apiDoFeed([])
    await abrirApp(falsa)

    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    await waitFor(() => expect(falsa.pedidos.some((p) => p.rota === ACOES_DE_COMUNICACAO)).toBe(true))
    expect(screen.queryByTestId('inicio-clube')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Feed' })).toBeNull()
  })
})
