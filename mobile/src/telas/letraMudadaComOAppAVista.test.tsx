// Com a letra do sistema mudada e o app à vista, o React Native só refaz as medidas se algo na tela mudar de
// tamanho. Que os textos crescem na hora só se prova no aparelho.
import { act, screen } from '@testing-library/react-native'
import { Dimensions, StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const janela = Dimensions.get('window')
const mudarLetra = (fontScale: number) =>
  act(async () => Dimensions.set({ window: { ...janela, fontScale }, screen: { ...janela, fontScale } }))

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
})

afterEach(async () => {
  await mudarLetra(janela.fontScale)
  jest.restoreAllMocks()
})

it('uma medida da raiz muda com a letra, sem ocupar lugar nem recriar os campos (RNF-21)', async () => {
  await mudarLetra(1)
  await abrirApp(apiFalsa({}))
  const campo = await screen.findByLabelText('Nome de usuário ou e-mail')
  const medida = () =>
    StyleSheet.flatten(screen.getByTestId('medida-da-letra', { includeHiddenElements: true }).props.style)
  expect(medida()).toEqual({ position: 'absolute', height: 0, width: 1 })

  await mudarLetra(1.15)
  expect(medida()).toEqual({ position: 'absolute', height: 0, width: 1.15 })
  expect(screen.getByLabelText('Nome de usuário ou e-mail')).toBe(campo)
})
