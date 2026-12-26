import { screen, within } from '@testing-library/react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPainel, comAcoes, doMes, painelCompleto, ACOES_DE_EVENTOS } from '@/test/painelFalso'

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

describe('painel completo no "Início" (RF-168, RF-102)', () => {
  it('mostra os atalhos e os blocos na ordem', async () => {
    await abrirApp(apiDoPainel(painelCompleto(), { [ACOES_DE_EVENTOS]: comAcoes('ver_eventos') }))

    await screen.findByRole('header', { name: 'Dezembro de 2026' })
    await screen.findByTestId('atalho-eventos')
    const blocos = [
      'Dezembro de 2026',
      'Hoje, 19/12/2026',
      'Próximos eventos',
      'Últimos comunicados',
      'Minhas cobranças',
    ]
    const cabecalhos = screen.getAllByRole('header').map((no) => no.props.children)
    expect(cabecalhos.filter((nome) => blocos.includes(nome))).toEqual(blocos)
    expect(screen.getByText('Olá, Ana Diretora.')).toBeOnTheScreen()
  })

  it('mostra os números do mês como a API manda, com a contagem do que há a receber', async () => {
    await abrirApp(apiDoPainel())

    for (const texto of [
      'Resultado',
      'R$ 450,50',
      'R$ 120,00',
      'R$ 330,50',
      'Saldo acumulado',
      'A receber no mês',
      'R$ 150,00',
      '2 cobranças',
    ]) {
      expect(await screen.findByText(texto)).toBeOnTheScreen()
    }
    // O destaque mostra o acumulado de hoje; este é o do mês.
    expect(within(screen.getByTestId('numeros-do-mes')).getByText('R$ 430,50')).toBeOnTheScreen()
  })

  it('diz de quando é o acumulado do mês, que no mês passado não é o de hoje', async () => {
    await abrirApp(apiDoPainel(painelCompleto({ mes: '2026-10', meses: { de: '2026-09', ate: '2026-11' } })))
    expect(await screen.findByText('No fim do mês')).toBeOnTheScreen()
    expect(screen.queryByText('Até hoje')).toBeNull()
  })

  it('no mês corrente, o acumulado do mês vai até hoje', async () => {
    await abrirApp(apiDoPainel(painelCompleto({ mes: '2026-11', meses: { de: '2026-09', ate: '2026-11' } })))
    expect(await screen.findByText('Até hoje')).toBeOnTheScreen()
  })

  it('um valor negativo sai com o sinal, e o mês sem lançamentos mostra zero, sem erro', async () => {
    const zerado = doMes({
      entradas: '0.00',
      saidas: '0.00',
      resultado: '-10.50',
      saldo_acumulado: '1234567.89',
      a_receber: { quantidade: 1, total: '0.00' },
      proporcao: null,
    })
    await abrirApp(apiDoPainel(painelCompleto({ do_mes: zerado })))

    expect(await screen.findByText('-R$ 10,50')).toBeOnTheScreen()
    expect(screen.getByText('R$ 1.234.567,89')).toBeOnTheScreen()
    expect(screen.getAllByText('R$ 0,00')).toHaveLength(3)
    expect(screen.getByText('1 cobrança')).toBeOnTheScreen()
    expect(screen.queryByText(/Não foi possível/)).toBeNull()
  })
})
