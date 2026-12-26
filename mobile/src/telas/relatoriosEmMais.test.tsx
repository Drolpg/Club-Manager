import { fireEvent, screen } from '@testing-library/react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  ACOES_DE_APROVACOES,
  ACOES_DE_COMUNICACAO,
  ACOES_DE_EVENTOS,
  ACOES_DO_FINANCEIRO,
} from '@/test/painelFalso'
import { abrirRelatorios, apiDosRelatorios, TIPOS } from '@/test/relatoriosFalsos'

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

describe('"Relatórios" em "Mais" (RF-168)', () => {
  it('aparece sem depender das ações gerais, abre a tela e "Voltar" leva a "Mais"', async () => {
    const falha = erroDaApi(500, 'ERRO', 'falhou')
    const api = apiDosRelatorios({
      [ACOES_DE_APROVACOES]: falha,
      [ACOES_DO_FINANCEIRO]: falha,
      [ACOES_DE_EVENTOS]: falha,
      [ACOES_DE_COMUNICACAO]: falha,
    })
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
    const botao = await screen.findByRole('button', { name: 'Relatórios' })
    expect(api.pedidos.some((pedido) => pedido.rota === TIPOS)).toBe(false)

    await fireEvent.press(botao)
    expect(await screen.findByRole('header', { name: 'Relatórios' })).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Pedir relatório' })).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId('relatorios-voltar'))
    expect(await screen.findByTestId('mais-sair')).toBeOnTheScreen()
    expect(screen.queryByRole('header', { name: 'Pedir relatório' })).toBeNull()
  })

  it('aberta direto, "Voltar" sai da tela', async () => {
    await abrirRelatorios(apiDosRelatorios())
    await fireEvent.press(screen.getByTestId('relatorios-voltar'))
    expect(screen.queryByRole('header', { name: 'Pedir relatório' })).toBeNull()
  })
})
