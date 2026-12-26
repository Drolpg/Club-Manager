import { act, screen } from '@testing-library/react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPainel, PAINEL } from '@/test/painelFalso'
import { definirRede } from '@/test/redeFalsa'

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

const SEM_PAINEL = 'O painel aparece quando a conexão voltar.'

describe('painel sem conexão (RF-171)', () => {
  it('sem painel carregado, avisa sem erro e consulta quando a rede volta', async () => {
    definirRede(false)
    await abrirApp(apiDoPainel())

    expect(await screen.findByText(SEM_PAINEL)).toBeOnTheScreen()
    expect(screen.queryByText(/Não foi possível/)).toBeNull()

    await act(async () => definirRede(true))

    expect(await screen.findByRole('header', { name: 'Dezembro de 2026' })).toBeOnTheScreen()
    expect(screen.queryByText(SEM_PAINEL)).toBeNull()
  })

  it('o painel carregado continua, com o mês e "Tentar de novo" bloqueados', async () => {
    const api = apiDoPainel()
    await abrirApp(api)
    await screen.findByRole('header', { name: 'Dezembro de 2026' })

    api.rotas[PAINEL] = erroDaApi(500, 'ERRO_INTERNO', 'Falhou no servidor.')
    await act(async () => screen.getByTestId('inicio-rolagem').props.refreshControl.props.onRefresh())
    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeEnabled()

    await act(async () => definirRede(false))

    expect(screen.getByRole('header', { name: 'Dezembro de 2026' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Mês anterior' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Ver minhas cobranças' })).toBeEnabled()
  })
})
