import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { erroDaApi } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { ACOES_DA_MARCA, apiDaMarca } from '@/test/marcaGestaoFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { comAcoes } from '@/test/painelFalso'
import { definirRede } from '@/test/redeFalsa'
import { abrirMais, quantos } from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirRede(true)
  guardado.set('cm.token', 'cma_guardado')
})

describe('"Marca" em "Mais" (RF-169)', () => {
  it('só consulta as ações da marca ao abrir "Mais"', async () => {
    const api = apiDaMarca()
    await abrirApp(api)
    await screen.findByText(/^Olá/)
    expect(quantos(api, ACOES_DA_MARCA)).toBe(0)

    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    expect(await screen.findByTestId('mais-marca')).toBeOnTheScreen()
    expect(quantos(api, ACOES_DA_MARCA)).toBe(1)
  })

  it('para quem só gerencia a marca, é o único botão de "Administração"', async () => {
    await abrirMais(apiDaMarca())
    expect(await screen.findByRole('header', { name: 'Administração' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Marca' })).toBeOnTheScreen()
    expect(screen.queryByTestId('mais-usuarios')).toBeNull()
    expect(screen.queryByTestId('mais-motivos')).toBeNull()
  })

  it.each([
    ['sem a ação', comAcoes()],
    ['com um código desconhecido', comAcoes('apagar_marca')],
    ['com a consulta em falha', erroDaApi(500, 'INTERNAL_ERROR')],
  ])('%s, não há botão e o resto de "Mais" continua', async (_caso, resposta) => {
    const api = apiDaMarca({ [ACOES_DA_MARCA]: resposta })
    await abrirMais(api)
    await waitFor(() => expect(quantos(api, ACOES_DA_MARCA)).toBeGreaterThan(0))
    expect(screen.queryByTestId('mais-marca')).toBeNull()
    expect(screen.queryByRole('header', { name: 'Administração' })).toBeNull()
    expect(screen.getByTestId('mais-perfil')).toBeOnTheScreen()
  })

  it('abre a tela e "Voltar" leva a "Mais"', async () => {
    await abrirMais(apiDaMarca())
    await fireEvent.press(await screen.findByTestId('mais-marca'))
    expect(await screen.findByRole('header', { name: 'Personalização da marca' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('marca-voltar'))
    expect(await screen.findByTestId('mais-sair')).toBeOnTheScreen()
  })
})
