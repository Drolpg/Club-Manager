// A conta do saldo no Início e o que espera validação. Os valores vêm da API; o app só soma os dois totais
// pendentes, em centavos inteiros (RNF-16).
import { fireEvent, screen, within } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  ACOES_DO_FINANCEIRO,
  apiDoPainel,
  comAcoes,
  doDia,
  doMes,
  painelCompleto,
  painelPorMes,
} from '@/test/painelFalso'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  mockEscala = 1
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const destaque = async () => within(await screen.findByTestId('destaque'))

type Validacao = { quantidade: number; total: string }
const pendencias = (pagamentos: Validacao, entradas: Validacao) =>
  painelCompleto({ hoje: doDia({ pendencias_de_validacao: { pagamentos, entradas } }) })
const NADA = { quantidade: 0, total: '0.00' }

describe('conta do saldo', () => {
  it('acumulado, menos comprometido, e o livre em destaque', async () => {
    await abrirApp(apiDoPainel())
    const conta = await destaque()

    expect(conta.getByLabelText('Acumulado: R$ 430,50')).toBeOnTheScreen()
    expect(conta.getByLabelText('Menos comprometido: R$ 70,00')).toBeOnTheScreen()
    expect(conta.getByText('Saldo livre hoje')).toBeOnTheScreen()
    expect(conta.getByText('R$ 360,50').props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
  })

  it('cada parte tem a sua explicação', async () => {
    await abrirApp(apiDoPainel())
    const conta = await destaque()
    for (const nome of ['Saldo acumulado', 'Comprometido', 'Saldo livre']) {
      expect(conta.getByRole('button', { name: `O que é ${nome}?` })).toBeOnTheScreen()
    }
  })

  it.each([1, 2])('negativo e valor grande cabem numa linha, com a letra em %s', async (escala) => {
    mockEscala = escala
    const hoje = doDia({
      saldo_acumulado: '-1234567890.12',
      comprometido: '9876543210.00',
      saldo_livre: '-11111111100.12',
      proporcao: null,
    })
    await abrirApp(apiDoPainel(painelCompleto({ hoje })))
    const conta = await destaque()
    for (const valor of ['-R$ 1.234.567.890,12', 'R$ 9.876.543.210,00', '-R$ 11.111.111.100,12']) {
      expect(conta.getByText(valor).props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
    }
  })

  it('no mês passado, a conta continua a de hoje', async () => {
    const novembro = painelCompleto({ mes: '2026-11', do_mes: doMes({ saldo_acumulado: '99.00' }) })
    await abrirApp(apiDoPainel(painelPorMes(painelCompleto(), { '2026-11': novembro }).responder))
    await destaque()
    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }))
    await screen.findByText('Entradas em nov.')

    const conta = await destaque()
    expect(conta.getByLabelText('Acumulado: R$ 430,50')).toBeOnTheScreen()
    expect(conta.queryByText('R$ 99,00')).toBeNull()
  })

  it('sem o acumulado de hoje, não finge a conta', async () => {
    const hoje = { ...doDia(), saldo_acumulado: undefined as unknown as string }
    const novembro = painelCompleto({ mes: '2026-11', hoje })
    await abrirApp(apiDoPainel(novembro))
    const conta = await destaque()
    expect(conta.getByLabelText('Comprometido: R$ 70,00')).toBeOnTheScreen()
    expect(conta.queryByText('Menos comprometido')).toBeNull()
    expect(conta.queryByText('Acumulado')).toBeNull()
  })
})

describe('esperando validação', () => {
  it('soma os dois totais em centavos e mantém o detalhe de cada um', async () => {
    const painel = pendencias({ quantidade: 1, total: '0.10' }, { quantidade: 2, total: '0.20' })
    await abrirApp(apiDoPainel(painel))
    const bloco = within(await screen.findByTestId('pendencias'))
    expect(bloco.getByText('Esperando validação')).toBeOnTheScreen()
    expect(bloco.getByText('R$ 0,30')).toBeOnTheScreen()
    expect(bloco.getByText('1 pagamento R$ 0,10 · 2 entradas R$ 0,20')).toBeOnTheScreen()
  })

  it('some quando não há nada pendente', async () => {
    await abrirApp(apiDoPainel(pendencias(NADA, NADA)))
    await screen.findByTestId('pendencias')
    expect(screen.queryByText('Esperando validação')).toBeNull()
    expect(screen.queryByRole('button', { name: 'O que é Esperando validação?' })).toBeNull()
  })

  it('quem só pode ver as entradas vai a elas, mesmo havendo pagamentos', async () => {
    const api = apiDoPainel(painelCompleto(), {
      [ACOES_DO_FINANCEIRO]: comAcoes('ver_entradas'),
      'GET /api/v1/financeiro/entradas/': () => json(200, { itens: [], tem_mais: false }),
      'GET /api/v1/financeiro/entradas/resumo/': () => json(200, { quantidade: 0, total: '0.00' }),
      'GET /api/v1/financeiro/categorias/': () => json(200, []),
    })
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('button', { name: /^Esperando validação,/ }))
    expect(await screen.findByRole('tab', { name: 'Entradas', selected: true })).toBeOnTheScreen()
  })

  it('só com pagamentos, quem não vê as cobranças não tem para onde ir', async () => {
    const painel = pendencias({ quantidade: 1, total: '10.00' }, NADA)
    await abrirApp(apiDoPainel(painel, { [ACOES_DO_FINANCEIRO]: comAcoes('ver_entradas') }))
    expect(await screen.findByText('Esperando validação')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: /^Esperando validação,/ })).toBeNull()
  })
})
