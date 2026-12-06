import { screen } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'

jest.mock('@/config/ambiente', () => ({ lerAmbiente: jest.fn() }))

const { lerAmbiente } = jest.requireMock('@/config/ambiente') as { lerAmbiente: jest.Mock }

describe('raiz do app', () => {
  it('mostra "Configuração inválida" com endereço inseguro fora do desenvolvimento', async () => {
    lerAmbiente.mockReturnValue({ endereco: 'http://api.exemplo.org', desenvolvimento: false })
    await renderRouter('./src/app')
    expect(await screen.findByText('Configuração inválida')).toBeOnTheScreen()
    const texto = 'Este aplicativo não está configurado para um servidor seguro.'
    expect(screen.getByText(texto)).toBeOnTheScreen()
  })

  it('abre o app com a configuração válida', async () => {
    lerAmbiente.mockReturnValue({ endereco: 'http://localhost:8080', desenvolvimento: true })
    await renderRouter('./src/app')
    expect(await screen.findByTestId('abertura')).toBeOnTheScreen()
    expect(screen.queryByText('Configuração inválida')).toBeNull()
  })
})
