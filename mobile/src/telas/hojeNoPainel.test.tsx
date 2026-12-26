import { screen } from '@testing-library/react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPainel, doDia, painelCompleto } from '@/test/painelFalso'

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

describe('bloco "Hoje" do painel (RF-168, RF-102)', () => {
  it('mostra a data, os saldos e as pendências como a API manda', async () => {
    await abrirApp(apiDoPainel())

    for (const texto of [
      'R$ 360,50',
      'Saldo livre hoje',
      'Menos comprometido',
      'R$ 70,00',
      'Esperando validação',
      'R$ 30,00',
      '1 pagamento R$ 10,00 · 2 entradas R$ 20,00',
      'Na sua fila',
      '4',
      'Gasto 5 · Evento 1 em análise',
      'Prestações de contas',
      '3 aguardando, 1 em atraso, 2 em conferência',
      'Inadimplência',
      '6 cobranças de 2 devedores',
      'R$ 55,00',
    ]) {
      expect(await screen.findByText(texto)).toBeOnTheScreen()
    }
    expect(screen.getByRole('header', { name: 'Hoje, 19/12/2026' })).toBeOnTheScreen()
  })

  it('usa o singular de um', async () => {
    const hoje = doDia({
      pendencias_de_validacao: {
        pagamentos: { quantidade: 2, total: '10.00' },
        entradas: { quantidade: 1, total: '20.00' },
      },
      inadimplencia: { cobrancas: 1, devedores: 1, total: '5.00' },
    })
    await abrirApp(apiDoPainel(painelCompleto({ hoje })))

    expect(await screen.findByText('2 pagamentos R$ 10,00 · 1 entrada R$ 20,00')).toBeOnTheScreen()
    expect(screen.getByText('1 cobrança de 1 devedor')).toBeOnTheScreen()
    expect(screen.getByText('R$ 5,00')).toBeOnTheScreen()
  })
})
