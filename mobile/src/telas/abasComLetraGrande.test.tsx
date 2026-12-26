// Com a letra do sistema a 200%, o rótulo das abas para de crescer antes de a última sair da tela.
import { screen, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { abrirApp } from '@/test/app'
import { json } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { ACOES_DE_APROVACOES, apiDoPainel, comAcoes, painelCompleto } from '@/test/painelFalso'

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: 2 }),
}))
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

it('os cinco rótulos e o selo crescem no máximo 20%, com o alvo e o nome lido inteiros', async () => {
  await abrirApp(
    apiDoPainel(painelCompleto(), {
      [ACOES_DE_APROVACOES]: comAcoes('ver_solicitacoes'),
      'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 3, mais_recente_id: null }),
    }),
  )
  await screen.findByRole('tab', { name: 'Avisos, 3 não lidos' })
  const abas = screen.getAllByTestId(/^aba-(inicio|aprovacoes|financeiro|notificacoes|mais)$/)
  expect(abas).toHaveLength(5)
  for (const [indice, rotulo] of ['Início', 'Aprovações', 'Financeiro', 'Avisos', 'Mais'].entries()) {
    const aba = abas[indice]!
    expect(within(aba).getByText(rotulo).props.maxFontSizeMultiplier).toBe(1.2)
    expect(StyleSheet.flatten(aba.props.style).minHeight).toBeGreaterThanOrEqual(48)
  }
  const selo = within(screen.getByTestId('aba-notificacoes-selo')).getByText('3')
  expect(selo.props.maxFontSizeMultiplier).toBe(1.2)
})
