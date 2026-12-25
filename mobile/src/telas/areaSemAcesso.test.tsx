// A área que perde o acesso sai da pilha e leva ao Início numa navegação só: o formulário que estava embaixo
// dela não fecha nem pergunta.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router, type Href } from 'expo-router'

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

const tocarNaAba = (nome: string) => fireEvent.press(screen.getByRole('tab', { name: nome }))
const em = (caminho: string) => waitFor(() => expect(screen).toHavePathname(caminho))

describe.each([
  ['Documentos', '/documentos', 'documentos-voltar'],
  ['Eventos', '/eventos', 'eventos-voltar'],
  ['Feed', '/feed', 'feed-voltar'],
])('%s sem acesso', (_nome, caminho, testID) => {
  async function abrirSobre(formulario: boolean) {
    await abrirApp(
      apiDoFeed([], {
        [ACOES_DE_COMUNICACAO]: () => json(200, { acoes: [] }),
        [ACOES_DE_EVENTOS]: () => json(200, { acoes: [] }),
      }),
    )
    await screen.findByText(/^Olá/)
    await tocarNaAba('Mais')
    await em('/mais')
    if (formulario) {
      await act(async () => router.push('/comunicado/novo'))
      await fireEvent.changeText(await screen.findByLabelText('Título'), 'Reunião de janeiro')
    }
    await act(async () => router.push(caminho as Href))
    await em('/')
    expect(screen.queryByTestId(testID, { includeHiddenElements: true })).toBeNull()
  }

  it('leva ao Início e deixa intacto o formulário que estava embaixo', async () => {
    await abrirSobre(true)

    expect(screen.queryByText('Descartar o que você preencheu?')).toBeNull()
    await tocarNaAba('Mais')
    await em('/comunicado/novo')
    expect(screen.getByLabelText('Título')).toHaveDisplayValue('Reunião de janeiro')
  })

  it('sem formulário, leva ao Início, e a aba volta ao que tinha', async () => {
    await abrirSobre(false)

    await tocarNaAba('Mais')
    await em('/mais')
  })
})
