import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import {
  abrirRelatorios,
  apiDosRelatorios,
  idDoPedido,
  paginaDePedidos,
  pedido,
  PEDIDOS,
} from '@/test/relatoriosFalsos'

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

const SEM_REDE = 'Os relatórios aparecem quando a conexão voltar.'
const parado = pedido(2, { situacao: 'EXPIRADO', disponivel: false, acoes: ['pedir_de_novo'] })

describe('relatórios sem rede (RF-171)', () => {
  it('o carregado continua e todas as ações ficam bloqueadas', async () => {
    const api = apiDosRelatorios({ [PEDIDOS]: paginaDePedidos([pedido(1), parado], true) })
    await abrirRelatorios(api)
    await screen.findByTestId(`pedido-${idDoPedido(1)}`)
    await screen.findByRole('button', { name: 'Pedir' })

    await act(async () => definirRede(false))
    const antes = api.pedidos.length

    expect(screen.getByTestId('faixa-sem-conexao')).toBeOnTheScreen()
    expect(screen.getByTestId(`pedido-${idDoPedido(1)}`)).toBeOnTheScreen()
    for (const nome of ['Pedir', 'Abrir', 'Pedir de novo', 'Carregar mais']) {
      expect(screen.getByRole('button', { name: nome })).toBeDisabled()
      await fireEvent.press(screen.getByRole('button', { name: nome }))
    }
    expect(api.pedidos).toHaveLength(antes)
    expect(screen.queryByText(SEM_REDE)).toBeNull()

    await act(async () => definirRede(true))
    expect(screen.getByRole('button', { name: 'Pedir' })).not.toBeDisabled()
  })

  it('"Tentar de novo" fica bloqueado sem rede', async () => {
    await abrirRelatorios(apiDosRelatorios({ [PEDIDOS]: erroDaApi(500, 'ERRO', 'Sem lista agora.') }))
    await screen.findByText('Sem lista agora.')

    await act(async () => definirRede(false))

    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeDisabled()
  })

  it('sem rede e sem nada carregado, diz quando os relatórios aparecem', async () => {
    const api = apiDosRelatorios()
    await abrirApp(api)
    await screen.findByText(/^Olá/)
    await act(async () => definirRede(false))
    await act(async () => router.push('/relatorios'))

    expect(await screen.findByText(SEM_REDE)).toBeOnTheScreen()
    expect(screen.queryByText('Carregando')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Pedir' })).toBeNull()
  })
})
