import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { apiFalsa, semConteudo, sessaoAtual, USUARIO_A } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

beforeEach(limparArmazenamento)

afterEach(() => {
  jest.restoreAllMocks()
})

describe('navegação', () => {
  it('usuário sem cargo e sem admin vê Início e Mais, troca o tema e sai como qualquer outro', async () => {
    guardado.set('cm.token', 'cma_guardado')
    const semCargo = { ...USUARIO_A, admin: false, tem_cargo: false }
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => void botoes?.[1]?.onPress?.())
    await abrirApp(
      apiFalsa({
        'GET /api/v1/marca/': marcaDoClube(),
        'GET /api/v1/acesso/configuracao/': () => new Response('{"google_client_id":null}', { status: 200 }),
        'GET /api/v1/acesso/app/sessao/': sessaoAtual(semCargo),
        'DELETE /api/v1/acesso/app/sessao/': semConteudo,
      }),
    )
    expect(await screen.findByText('Olá, Ana Diretora.')).toBeOnTheScreen()
    expect(screen.getByRole('tab', { name: 'Início' })).toBeOnTheScreen()
    expect(screen.getAllByTestId('aba-inicio-icone').length).toBeGreaterThan(0)
    expect(screen.getAllByTestId('aba-mais-icone').length).toBeGreaterThan(0)
    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('radio', { name: 'Neutro' }))
    await waitFor(() => expect(guardado.get('cm.tema')).toBe('neutro'))
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }))
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
  })

  it('fora da sessão, a rota logada leva à entrada', async () => {
    await abrirApp(
      apiFalsa({
        'GET /api/v1/marca/': marcaDoClube(),
        'GET /api/v1/acesso/configuracao/': () => new Response('{"google_client_id":null}', { status: 200 }),
      }),
    )
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(screen.queryByText(/Olá/)).toBeNull()
  })
})
