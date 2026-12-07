import { lerAmbiente } from './ambiente'

describe('ambiente do build', () => {
  const original = process.env.EXPO_PUBLIC_API_URL

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = original
  })

  it('lê o endereço público da API e se o pacote é de desenvolvimento', () => {
    process.env.EXPO_PUBLIC_API_URL = 'https://api.exemplo.org'
    expect(lerAmbiente()).toEqual({ endereco: 'https://api.exemplo.org', desenvolvimento: true })
  })
})
