import { GoogleSignin } from '@react-native-google-signin/google-signin'

import { configurar, desfazer, disponivel, entrar } from './google'

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(), signIn: jest.fn(), signOut: jest.fn() },
  isSuccessResponse: (resposta: { type: string }) => resposta.type === 'success',
  isErrorWithCode: (erro: unknown) => typeof erro === 'object' && erro !== null && 'code' in erro,
  statusCodes: {
    SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
    PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
  },
}))

const biblioteca = GoogleSignin as unknown as Record<string, jest.Mock>

describe('adaptador do login do Google', () => {
  it('configura com o client id web vindo da API', () => {
    configurar('web-client-id')
    expect(biblioteca.configure).toHaveBeenCalledWith({ webClientId: 'web-client-id' })
  })

  it('está disponível só com o Google Play no aparelho', async () => {
    biblioteca.hasPlayServices?.mockResolvedValueOnce(true)
    expect(await disponivel()).toBe(true)
    biblioteca.hasPlayServices?.mockRejectedValueOnce({ code: 'PLAY_SERVICES_NOT_AVAILABLE' })
    expect(await disponivel()).toBe(false)
  })

  it('devolve a credencial quando a escolha de conta dá certo', async () => {
    biblioteca.signIn?.mockResolvedValueOnce({ type: 'success', data: { idToken: 'credencial' } })
    expect(await entrar()).toEqual({ tipo: 'credencial', credencial: 'credencial' })
  })

  it('cancelar a escolha de conta não é erro', async () => {
    biblioteca.signIn?.mockResolvedValueOnce({ type: 'cancelled', data: null })
    expect(await entrar()).toEqual({ tipo: 'cancelado' })
    biblioteca.signIn?.mockRejectedValueOnce({ code: 'SIGN_IN_CANCELLED' })
    expect(await entrar()).toEqual({ tipo: 'cancelado' })
  })

  it('qualquer outra falha da biblioteca, ou sucesso sem credencial, vale como indisponível', async () => {
    biblioteca.signIn?.mockRejectedValueOnce({ code: 'DEVELOPER_ERROR' })
    expect(await entrar()).toEqual({ tipo: 'indisponivel' })
    biblioteca.signIn?.mockResolvedValueOnce({ type: 'success', data: { idToken: null } })
    expect(await entrar()).toEqual({ tipo: 'indisponivel' })
  })

  it('desfaz a escolha de conta, sem lançar erro', async () => {
    biblioteca.signOut?.mockRejectedValueOnce(new Error('sem sessão'))
    await expect(desfazer()).resolves.toBeUndefined()
    expect(biblioteca.signOut).toHaveBeenCalled()
  })
})
