// O painel de filtros é longo: o botão do fim dele o fecha e leva a pessoa ao resultado.
import { fireEvent, screen } from '@testing-library/react-native'
import { FlatList } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { abrirAprovacoes, apiDasAprovacoes } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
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

const aba = async (nome: string) => fireEvent.press(await screen.findByRole('tab', { name: nome }))

it.each([
  [
    'aprovacoes',
    async () => {
      await abrirAprovacoes(apiDasAprovacoes())
      await aba('Todas')
    },
    'Recusada',
  ],
  [
    'minhas-cobrancas',
    async () => {
      const vazia = () => json(200, { itens: [], tem_mais: false })
      await abrirApp(
        apiFinanceiroFalsa(rotasBaseFinanceiro({ 'GET /api/v1/financeiro/minhas-cobrancas/': vazia })),
      )
      await aba('Financeiro')
    },
    'Atrasada',
  ],
])('em %s, "Ver resultados" fecha o painel e mantém o filtro', async (prefixo, abrir, escolha) => {
  const rolar = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => undefined)
  await abrir()
  await fireEvent.press(await screen.findByTestId(`${prefixo}-filtros`))
  await fireEvent.press(await screen.findByRole('radio', { name: escolha }))
  const painel = await screen.findByTestId(`${prefixo}-painel-de-filtros`)
  await fireEvent(screen.getByTestId(`${prefixo}-area-dos-filtros`), 'layout', {
    nativeEvent: { layout: { x: 0, y: 120, width: 328, height: 900 } },
  })

  await fireEvent.press(screen.getByRole('button', { name: 'Ver resultados' }))

  expect(painel).not.toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Filtros (1)' })).toBeOnTheScreen()
  expect(rolar).toHaveBeenCalledWith({ offset: 120, animated: false })
})
