import { GoogleSignin } from '@react-native-google-signin/google-signin'

import { entrar } from './google'

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(), signIn: jest.fn(), signOut: jest.fn() },
  isSuccessResponse: (resposta: { type: string }) => resposta.type === 'success',
  isErrorWithCode: (erro: unknown) => typeof erro === 'object' && erro !== null && 'code' in erro,
  statusCodes: { SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED' },
}))

const biblioteca = GoogleSignin as unknown as Record<string, jest.Mock>

function escolha(nome: string | null) {
  const user = { name: nome, email: 'carla@example.org' }
  return { type: 'success', data: { idToken: 'credencial', user } }
}

describe('nome da conta Google na escolha de conta', () => {
  it('devolve o nome da conta junto com a credencial', async () => {
    biblioteca.signIn?.mockResolvedValueOnce(escolha('Carla Convidada'))
    expect(await entrar()).toEqual({ tipo: 'credencial', credencial: 'credencial', nome: 'Carla Convidada' })
  })

  it.each([[null], ['']])('sem nome na conta (%j), devolve só a credencial', async (nome) => {
    biblioteca.signIn?.mockResolvedValueOnce(escolha(nome))
    const resultado = await entrar()
    expect(resultado).toEqual({ tipo: 'credencial', credencial: 'credencial' })
    expect(resultado).not.toHaveProperty('nome')
  })
})
