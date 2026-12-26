import { fireEvent, screen } from '@testing-library/react-native'

import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPerfil, MEU_ACESSO } from '@/test/painelFalso'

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

describe('"Meu perfil" em "Mais" (RF-167, RF-100)', () => {
  it('as permissões só são pedidas depois do toque, a tela abre e "Voltar" leva a "Mais"', async () => {
    const api = apiDoPerfil()
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))

    const botao = await screen.findByRole('button', { name: 'Meu perfil' })
    expect(api.pedidos.some((pedido) => pedido.rota === MEU_ACESSO)).toBe(false)
    await fireEvent.press(botao)

    expect(await screen.findByRole('header', { name: 'Meu perfil' })).toBeOnTheScreen()
    expect(await screen.findByRole('header', { name: 'Cadastro' })).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId('perfil-voltar'))

    expect(await screen.findByTestId('mais-sair')).toBeOnTheScreen()
    expect(screen.queryByRole('header', { name: 'Cadastro' })).toBeNull()
  })
})
