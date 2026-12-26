import { fireEvent, screen } from '@testing-library/react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPainel, doMes, painelCompleto, painelPorMes } from '@/test/painelFalso'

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

const novembro = painelCompleto({ mes: '2026-11', do_mes: doMes({ entradas: '11.00' }) })
const outubro = painelCompleto({ mes: '2026-10', do_mes: doMes({ entradas: '10.00' }) })

const anterior = () => screen.getByRole('button', { name: 'Mês anterior' })
const proximo = () => screen.getByRole('button', { name: 'Próximo mês' })

describe('troca de mês no painel (RF-168)', () => {
  it('consulta o mês vizinho, para nos limites da API e não muda o bloco "Hoje"', async () => {
    const meses = painelPorMes(painelCompleto(), { '2026-11': novembro, '2026-10': outubro })
    await abrirApp(apiDoPainel(meses.responder))

    expect(await screen.findByRole('header', { name: 'Dezembro de 2026' })).toBeOnTheScreen()
    expect(proximo()).toBeDisabled()

    await fireEvent.press(anterior())
    expect(await screen.findByRole('header', { name: 'Novembro de 2026' })).toBeOnTheScreen()
    expect(screen.getByText('R$ 11,00')).toBeOnTheScreen()
    expect(screen.getByText('R$ 360,50')).toBeOnTheScreen()

    await fireEvent.press(anterior())
    expect(await screen.findByRole('header', { name: 'Outubro de 2026' })).toBeOnTheScreen()
    expect(anterior()).toBeDisabled()

    await fireEvent.press(proximo())
    expect(await screen.findByRole('header', { name: 'Novembro de 2026' })).toBeOnTheScreen()
    expect(meses.pedidos.slice(0, 3)).toEqual([null, '2026-11', '2026-10'])
  })

  it('um mês recusado mostra a mensagem da API e mantém o último painel', async () => {
    const meses = painelPorMes(painelCompleto(), {
      '2026-11': erroDaApi(400, 'MES_INVALIDO', 'Mês fora do período.'),
    })
    await abrirApp(apiDoPainel(meses.responder))

    await screen.findByRole('header', { name: 'Dezembro de 2026' })
    await fireEvent.press(anterior())

    expect(
      await screen.findByText('Não foi possível carregar o painel: Mês fora do período.'),
    ).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Dezembro de 2026' })).toBeOnTheScreen()
  })
})
