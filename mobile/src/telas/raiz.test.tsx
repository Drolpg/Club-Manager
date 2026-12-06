import { screen } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'

jest.mock('@/config/ambiente', () => ({ lerAmbiente: jest.fn() }))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

const { lerAmbiente } = jest.requireMock('@/config/ambiente') as { lerAmbiente: jest.Mock }

// Nenhum teste fala com a rede de verdade: o fetch global recusa tudo.
beforeEach(() => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'))
})

describe('raiz do app', () => {
  it('mostra "Configuração inválida" com endereço inseguro fora do desenvolvimento', async () => {
    lerAmbiente.mockReturnValue({ endereco: 'http://api.exemplo.org', desenvolvimento: false })
    await renderRouter('./src/app')
    expect(await screen.findByText('Configuração inválida')).toBeOnTheScreen()
    const texto = 'Este aplicativo não está configurado para um servidor seguro.'
    expect(screen.getByText(texto)).toBeOnTheScreen()
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('abre o app com a configuração válida', async () => {
    lerAmbiente.mockReturnValue({ endereco: 'http://localhost:8080', desenvolvimento: true })
    await renderRouter('./src/app')
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(screen.queryByText('Configuração inválida')).toBeNull()
  })
})
