import { act, fireEvent, screen } from '@testing-library/react-native'
import { Dimensions, KeyboardAvoidingView, StyleSheet } from 'react-native'

import { apiFalsa, json, semConteudo } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

const JANELA_INICIAL = Dimensions.get('window')
const TELA_INICIAL = Dimensions.get('screen')

beforeEach(limparArmazenamento)

afterEach(() => {
  act(() => {
    Dimensions.set({ window: JANELA_INICIAL, screen: TELA_INICIAL })
  })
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

describe('rolagem do cadastro ao mudar a fonte do sistema (RNF-21)', () => {
  it('não usa behavior="height" no Android, usa flexGrow: 1 e preserva textos com fontScale 2', async () => {
    const comportamentos: (string | undefined)[] = []
    const renderOriginal = KeyboardAvoidingView.prototype.render
    jest.spyOn(KeyboardAvoidingView.prototype, 'render').mockImplementation(function (
      this: KeyboardAvoidingView,
    ) {
      if (this.props.testID === 'fluxo-teclado') comportamentos.push(this.props.behavior)
      return renderOriginal.call(this)
    })

    await abrirCadastro()

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Carla Convidada')
    await fireEvent.changeText(screen.getByLabelText('Nome de usuário'), 'carla.dir')
    await fireEvent.changeText(screen.getByLabelText('Telefone'), '(11) 98888-7777')

    expect(comportamentos.length).toBeGreaterThan(0)
    expect(comportamentos).not.toContain('height')

    const rolagem = screen.getByTestId('fluxo-rolagem')
    expect(StyleSheet.flatten(rolagem.props.style)?.flex).toBe(1)
    expect(StyleSheet.flatten(rolagem.props.contentContainerStyle)?.flexGrow).toBe(1)

    await act(async () => {
      Dimensions.set({
        window: { ...JANELA_INICIAL, fontScale: 2 },
        screen: { ...TELA_INICIAL, fontScale: 2 },
      })
    })

    expect(screen.getByLabelText('Nome')).toHaveDisplayValue('Carla Convidada')
    expect(screen.getByLabelText('Nome de usuário')).toHaveDisplayValue('carla.dir')
    expect(screen.getByLabelText('Telefone')).toHaveDisplayValue('(11) 98888-7777')
    expect(screen.getByRole('button', { name: 'Cadastrar' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen()
  })
})
