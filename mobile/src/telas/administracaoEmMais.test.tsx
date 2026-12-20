import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { abrirMais, ACOES_DE_ACESSO, apiDaAdministracao, CONVITES, quantos } from '@/test/usuariosFalsos'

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

describe('"Administração" em "Mais" (RF-169)', () => {
  it('não consulta as ações na entrada do app, só ao abrir "Mais"', async () => {
    const api = apiDaAdministracao(['gerenciar_convites'])
    await abrirApp(api)
    await screen.findByText(/^Olá/)
    expect(quantos(api, ACOES_DE_ACESSO)).toBe(0)

    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    expect(await screen.findByRole('header', { name: 'Administração' })).toBeOnTheScreen()
    expect(quantos(api, ACOES_DE_ACESSO)).toBe(1)
  })

  it('mostra "Convites" a quem a API libera, abre a tela e "Voltar" leva a "Mais"', async () => {
    const api = apiDaAdministracao(['gerenciar_convites'])
    await abrirMais(api)
    await fireEvent.press(await screen.findByTestId('mais-convites'))
    expect(await screen.findByRole('header', { name: 'Convites' })).toBeOnTheScreen()
    expect(await screen.findByText('Nenhum convite.')).toBeOnTheScreen()
    expect(quantos(api, CONVITES)).toBe(1)

    await fireEvent.press(screen.getByTestId('convites-voltar'))
    expect(await screen.findByTestId('mais-sair')).toBeOnTheScreen()
  })

  it('sem nenhuma ação, a seção não existe', async () => {
    const api = apiDaAdministracao([])
    await abrirMais(api)
    await waitFor(() => expect(quantos(api, ACOES_DE_ACESSO)).toBe(1))
    expect(screen.queryByRole('header', { name: 'Administração' })).toBeNull()
    expect(screen.queryByTestId('mais-convites')).toBeNull()
  })

  it('código de ação desconhecido não vira botão', async () => {
    const api = apiDaAdministracao(['outra_coisa'])
    await abrirMais(api)
    await waitFor(() => expect(quantos(api, ACOES_DE_ACESSO)).toBe(1))
    expect(screen.queryByRole('header', { name: 'Administração' })).toBeNull()
  })

  it('se a consulta falhar, a seção não aparece e o resto de "Mais" continua', async () => {
    const api = apiDaAdministracao([], { [ACOES_DE_ACESSO]: erroDaApi(500, 'ERRO', 'falhou') })
    await abrirMais(api)
    await waitFor(() => expect(quantos(api, ACOES_DE_ACESSO)).toBe(1))
    expect(screen.queryByRole('header', { name: 'Administração' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Relatórios' })).toBeOnTheScreen()
  })
})
