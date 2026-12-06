import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { apiFalsa, semConteudo, sessaoAtual } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8080', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '0.1.0' } } }))

beforeEach(() => {
  limparArmazenamento()
  guardado.set('cm.token', 'cma_guardado')
})

function apiDentro() {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube({ tema_padrao: 'claro' }),
    'GET /api/v1/acesso/configuracao/': () => new Response('{"google_client_id":null}', { status: 200 }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
  })
}

async function abrirMais(api = apiDentro()) {
  await abrirApp(api)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Mais' }))
  await screen.findByText('Conta')
  return api
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('aba Mais', () => {
  it('mostra a conta como a API devolve, os três temas com o padrão do clube e a versão', async () => {
    await abrirMais()
    expect(screen.getByText('Ana Diretora')).toBeOnTheScreen()
    expect(screen.getByText('ana')).toBeOnTheScreen()
    expect(screen.getByText('ana@example.org')).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Claro, padrão do clube' })).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Escuro' })).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Neutro' })).toBeOnTheScreen()
    expect(screen.getByText('Versão 0.1.0')).toBeOnTheScreen()
  })

  it('trocar o tema vale na hora e fica guardado, sem pedido à API', async () => {
    const api = await abrirMais()
    const antes = api.pedidos.length
    await fireEvent.press(screen.getByRole('radio', { name: 'Escuro' }))
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Escuro' })).toBeChecked())
    expect(guardado.get('cm.tema')).toBe('escuro')
    expect(api.pedidos).toHaveLength(antes)
  })

  it('sair pede confirmação; cancelar não sai', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    const api = await abrirMais()
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }))
    const [titulo, texto, botoes] = alerta.mock.calls[0] ?? []
    expect(titulo).toBe('Sair do app?')
    expect(texto).toBe('Você vai precisar entrar de novo neste aparelho.')
    expect(botoes?.map((botao) => botao.text)).toEqual(['Cancelar', 'Sair'])
    botoes?.[0]?.onPress?.()
    expect(api.pedidos.some((pedido) => pedido.rota.startsWith('DELETE'))).toBe(false)
    expect(guardado.get('cm.token')).toBe('cma_guardado')
  })

  it('sair confirmado encerra a sessão na API, apaga o token e volta à entrada', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    const api = await abrirMais()
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }))
    await alerta.mock.calls[0]?.[2]?.[1]?.onPress?.()
    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    expect(guardado.has('cm.token')).toBe(false)
    expect(api.pedidos.some((pedido) => pedido.rota === 'DELETE /api/v1/acesso/app/sessao/')).toBe(true)
    expect(screen.queryByText('Sua sessão terminou. Entre de novo.')).toBeNull()
  })
})
