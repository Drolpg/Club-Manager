// O filtro escolhido numa lista continua ligado quando a pessoa troca de opção na mesma tela e volta.
import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { abrirAprovacoes, apiDasAprovacoes, consultasDe } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { apiDeEventos, LISTA_DE_EVENTOS } from '@/test/eventosFalsos'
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

const abrirOpcao = async (nome: string | RegExp) =>
  fireEvent.press(await screen.findByRole('tab', { name: nome }))
const filtros = (nome: string) => screen.findByRole('button', { name: nome })

it('em Aprovações, "Todas" volta com o filtro de antes', async () => {
  const api = apiDasAprovacoes()
  await abrirAprovacoes(api)
  await abrirOpcao('Todas')
  await fireEvent.press(await filtros('Filtros'))
  await fireEvent.press(await screen.findByRole('radio', { name: 'Recusada' }))

  await abrirOpcao('Pendências')
  await abrirOpcao('Todas')

  expect(await filtros('Filtros (1)')).toBeOnTheScreen()
  expect(consultasDe(api, '/api/v1/aprovacoes/solicitacoes/').at(-1)?.get('situacao')).toBe('RECUSADA')
})

it('em Eventos, "Todos os eventos" volta com o filtro de antes', async () => {
  const api = apiDeEventos(['ver_eventos'])
  await abrirApp(api)
  await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
  await abrirOpcao('Todos os eventos')
  await fireEvent.press(await filtros('Filtros'))
  await fireEvent.press(await screen.findByTestId('eventos-filtro-situacao-CANCELADO'))

  await abrirOpcao('Calendário')
  await abrirOpcao('Todos os eventos')

  expect(await filtros('Filtros (1)')).toBeOnTheScreen()
  const pedidos = api.pedidos.filter((pedido) => pedido.rota === LISTA_DE_EVENTOS)
  expect(pedidos.at(-1)?.parametros.get('situacao')).toBe('CANCELADO')
})

describe('em Financeiro', () => {
  const VAZIA = () => json(200, { itens: [], tem_mais: false })

  async function abrir() {
    const api = apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        'GET /api/v1/financeiro/acoes/': () =>
          json(200, {
            acoes: [
              'ver_cobrancas',
              'ver_entradas',
              'ver_recorrencias',
              'ver_suspensoes',
              'ver_saidas',
              'ver_lancamentos',
            ],
          }),
        'GET /api/v1/financeiro/minhas-cobrancas/': VAZIA,
        'GET /api/v1/financeiro/cobrancas/': VAZIA,
        'GET /api/v1/financeiro/entradas/': VAZIA,
        'GET /api/v1/financeiro/saidas/': VAZIA,
        'GET /api/v1/financeiro/lancamentos/': VAZIA,
        'GET /api/v1/financeiro/recorrencias/': () => json(200, []),
        'GET /api/v1/financeiro/suspensoes/': () => json(200, []),
      }),
    )
    await abrirApp(api)
    await abrirOpcao('Financeiro')
    return api
  }

  it.each([
    ['Minhas', 'minhas-cobrancas', 'Atrasada'],
    ['Gestão', 'cobrancas', 'Atrasada'],
    ['Entradas', 'entradas', 'Rejeitada'],
    ['Recorrências', 'recorrencias', null],
    ['Suspensões', 'suspensoes', null],
    ['Saídas', 'saidas', 'Em conferência'],
    ['Lançamentos', 'lancamentos', 'Entrada'],
  ])('%s volta com o filtro de antes, sem levá-lo às outras', async (opcao, prefixo, escolha) => {
    await abrir()
    await abrirOpcao(opcao)
    await fireEvent.press(await screen.findByTestId(`${prefixo}-filtros`))
    await fireEvent.press(
      escolha
        ? await screen.findByRole('radio', { name: escolha })
        : await screen.findByTestId(`${prefixo}-situacao-todas`),
    )
    await waitFor(() =>
      expect(screen.getByTestId(`${prefixo}-filtros`)).toHaveProp('accessibilityLabel', 'Filtros (1)'),
    )

    await abrirOpcao(opcao === 'Minhas' ? 'Gestão' : 'Minhas')
    expect(await filtros('Filtros')).toBeOnTheScreen()
    await abrirOpcao(opcao)

    expect(await filtros('Filtros (1)')).toBeOnTheScreen()
  })
})
