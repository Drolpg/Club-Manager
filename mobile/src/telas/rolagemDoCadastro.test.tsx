import { fireEvent, screen } from '@testing-library/react-native'
import { KeyboardAvoidingView, StyleSheet } from 'react-native'

import { apiFalsa, json, semConteudo } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

beforeEach(limparArmazenamento)

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrirCadastro() {
  const api = apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'POST /api/v1/acesso/app/convites/consultar/': semConteudo,
  })
  await abrirApp(api)
  await fireEvent.press(await screen.findByRole('button', { name: 'Tenho um convite ou um link' }))
  await fireEvent.changeText(await screen.findByLabelText('Link'), 'https://clube.exemplo.org/convite/abc')
  await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }))
  await screen.findByRole('button', { name: 'Cadastrar' })
}

describe('rolagem do cadastro com o teclado aberto (RNF-21)', () => {
  it('no Android usa behavior="height" e a rolagem cresce com o conteúdo', async () => {
    const comportamentos: (string | undefined)[] = []
    const renderOriginal = KeyboardAvoidingView.prototype.render
    jest.spyOn(KeyboardAvoidingView.prototype, 'render').mockImplementation(function (
      this: KeyboardAvoidingView,
    ) {
      if (this.props.testID === 'fluxo-teclado') comportamentos.push(this.props.behavior)
      return renderOriginal.call(this)
    })

    await abrirCadastro()

    // A janela não encolhe com o teclado no Android 15 ou mais novo: sem este ajuste ele cobre os botões.
    expect(comportamentos.length).toBeGreaterThan(0)
    expect(new Set(comportamentos)).toEqual(new Set(['height']))

    const rolagem = screen.getByTestId('fluxo-rolagem')
    expect(StyleSheet.flatten(rolagem.props.style)?.flex).toBe(1)
    expect(StyleSheet.flatten(rolagem.props.contentContainerStyle)?.flexGrow).toBe(1)
    expect(screen.getByRole('button', { name: 'Cadastrar' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen()
  })
})
