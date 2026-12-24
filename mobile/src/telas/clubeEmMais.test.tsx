import { fireEvent, screen, within } from '@testing-library/react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { json } from '@/test/apiFalsa'
import { apiDeDocumentos } from '@/test/documentosFalsos'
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

const irAoMais = async () => fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))

describe('grupo "Clube" em "Mais" (RF-166, RF-167, ADR-026)', () => {
  it('mostra Eventos, Documentos e Feed, nesta ordem, quando a API deixa ver as três áreas', async () => {
    await abrirApp(
      apiDeDocumentos(['ver_documentos', 'ver_feed'], {
        [ACOES_DE_EVENTOS]: () => json(200, { acoes: ['ver_eventos'] }),
      }),
    )
    await irAoMais()

    await screen.findByTestId('mais-feed')
    const itens = screen.getAllByTestId(/^mais-(eventos|documentos|feed)$/).map((b) => b.props.testID)
    expect(itens).toEqual(['mais-eventos', 'mais-documentos', 'mais-feed'])
  })

  it('só mostra a área que a API informa, e o toque abre a área', async () => {
    await abrirApp(apiDeDocumentos(['ver_documentos']))
    await irAoMais()

    await fireEvent.press(await screen.findByTestId('mais-documentos'))

    expect(await screen.findByRole('header', { name: 'Documentos' })).toBeOnTheScreen()
    expect(screen.queryByTestId('mais-eventos')).toBeNull()
    expect(screen.queryByTestId('mais-feed')).toBeNull()
  })

  it('sem nenhuma área, o grupo não aparece', async () => {
    await abrirApp(apiDeDocumentos([]))
    await irAoMais()

    await screen.findByTestId('mais-sair')
    expect(screen.queryByTestId('mais-clube')).toBeNull()
  })

  it('"Pedir gasto" vem primeiro, só quando a API permite, e abre o formulário', async () => {
    await abrirApp(
      apiDeDocumentos(['ver_documentos'], {
        'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['pedir_gasto'] }),
      }),
    )
    await irAoMais()

    await screen.findByTestId('mais-pedir-gasto')
    const itens = within(screen.getByTestId('mais-clube')).getAllByRole('button')
    expect(itens.map((b) => b.props.testID)).toEqual(['mais-pedir-gasto', 'mais-documentos'])
    await fireEvent.press(screen.getByTestId('mais-pedir-gasto'))

    expect(await screen.findByRole('header', { name: 'Pedir gasto' })).toBeOnTheScreen()
  })
})
