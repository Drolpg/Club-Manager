import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { json } from '@/test/apiFalsa'
import { ACOES_DE_COMUNICACAO, apiDeDocumentos } from '@/test/documentosFalsos'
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

describe('entrada "Documentos" na seção "Clube" do Início (RF-167, ADR-026)', () => {
  it('mostra "Documentos" só quando a API devolve ver_documentos e abre a área', async () => {
    await abrirApp(apiDeDocumentos(['ver_documentos']))

    await fireEvent.press(await screen.findByRole('button', { name: 'Documentos' }))

    expect(await screen.findByRole('header', { name: 'Documentos' })).toBeOnTheScreen()
  })

  it('mostra "Documentos" depois de "Eventos" quando a API devolve os dois', async () => {
    await abrirApp(
      apiDeDocumentos(['ver_documentos'], {
        [ACOES_DE_EVENTOS]: () => json(200, { acoes: ['ver_eventos'] }),
      }),
    )

    await screen.findByRole('button', { name: 'Documentos' })

    const botoes = screen.getAllByTestId(/^inicio-(eventos|documentos)$/).map((b) => b.props.testID)
    expect(botoes).toEqual(['inicio-eventos', 'inicio-documentos'])
  })

  it('sem ver_documentos, o botão não aparece, mesmo com as outras ações da comunicação', async () => {
    await abrirApp(apiDeDocumentos(['enviar_documento', 'registrar_ata']))

    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Documentos' })).toBeNull()
  })

  it('sem ações de nenhuma área, a seção não aparece', async () => {
    const falsa = apiDeDocumentos([])
    await abrirApp(falsa)

    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    await waitFor(() => expect(falsa.pedidos.some((p) => p.rota === ACOES_DE_COMUNICACAO)).toBe(true))
    expect(screen.queryByTestId('inicio-clube')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Documentos' })).toBeNull()
  })
})
