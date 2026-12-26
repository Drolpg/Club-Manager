// Com a letra do sistema mudada e o app à vista, o React Native só refaz as medidas se algo na tela mudar de
// tamanho. Que os textos crescem na hora só se prova no aparelho.
import { act, render, screen } from '@testing-library/react-native'
import { Dimensions, StyleSheet } from 'react-native'

import { apiFalsa } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { criarProvedores } from '@/test/provedores'
import { Atalhos } from '@/ui'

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

// O React Native guarda a base da coluna de um elemento que já existe, e a mudança dela não vale: 1 → 1,5
// continuaria em quatro colunas, com os nomes cortados.
it('os atalhos nascem de novo só quando o arranjo das colunas muda (RNF-21)', async () => {
  await mudarLetra(1)
  const { Provedores } = criarProvedores(apiFalsa({ 'GET /api/v1/marca/': marcaDoClube() }))
  await render(
    <Provedores>
      <Atalhos itens={[{ chave: 'd', rotulo: 'Documentos', icone: 'document-outline', aoTocar: () => {} }]} />
    </Provedores>,
  )
  await screen.findByTestId('atalho-d')
  const atalho = () => screen.getByTestId('atalho-d')
  const emQuatro = atalho()
  await mudarLetra(1.05)
  expect(atalho()).toBe(emQuatro)

  await mudarLetra(1.5)
  const emDuas = atalho()
  expect(emDuas).not.toBe(emQuatro)
  await mudarLetra(1.7)
  expect(atalho()).not.toBe(emDuas)
})
