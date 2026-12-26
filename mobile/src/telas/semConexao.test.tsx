import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { apiFalsa, json, semConteudo, sessaoAtual } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { googleFalso } from '@/test/googleFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

const FAIXA = 'Sem conexão. Você vê o que já foi carregado; as ações voltam com a conexão.'

function rotas() {
  return {
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: 'web-client-id.apps' }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
  }
}

beforeEach(() => {
  limparArmazenamento()
  googleFalso.disponivel.mockResolvedValue(true)
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('sem rede', () => {
  it('na entrada, mostra a faixa e bloqueia os botões; com a rede de volta, libera', async () => {
    await abrirApp(apiFalsa(rotas()))
    expect(await screen.findByRole('button', { name: 'Entrar com o Google' })).toBeOnTheScreen()
    await act(async () => definirRede(false))
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Entrar com o Google' })).toBeDisabled()
    await act(async () => definirRede(true))
    await waitFor(() => expect(screen.queryByText(FAIXA)).toBeNull())
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled()
  })

  it('dentro do app, mostra a faixa, mantém o carregado e deixa trocar o tema e sair', async () => {
    guardado.set('cm.token', 'cma_guardado')
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => void botoes?.[1]?.onPress?.())
    const api = apiFalsa(rotas())
    await abrirApp(api)
    expect(await screen.findByText('Olá, Ana Diretora.')).toBeOnTheScreen()
    await act(async () => {
      definirRede(false)
      api.desligarRede()
    })
    expect(await screen.findByText(FAIXA)).toBeOnTheScreen()
    expect(screen.getByText('Olá, Ana Diretora.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('radio', { name: 'Escuro' }))
    await waitFor(() => expect(guardado.get('cm.tema')).toBe('escuro'))
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }))
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(guardado.has('cm.token')).toBe(false)
  })

  it('abrindo sem rede com sessão, mostra "Sem conexão" e entra ao tentar de novo', async () => {
    guardado.set('cm.token', 'cma_guardado')
    definirRede(false)
    const api = apiFalsa(rotas())
    api.desligarRede()
    await abrirApp(api)
    expect(await screen.findByText('Sem conexão')).toBeOnTheScreen()
    const semServidor = 'Não foi possível falar com o servidor. Confira a sua conexão.'
    expect(screen.getByText(semServidor)).toBeOnTheScreen()
    expect(guardado.get('cm.token')).toBe('cma_guardado')
    await act(async () => {
      definirRede(true)
      api.ligarRede()
    })
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Olá, Ana Diretora.')).toBeOnTheScreen()
  })
})
