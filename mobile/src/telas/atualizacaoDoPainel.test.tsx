import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { focusManager } from '@tanstack/react-query'
import { Alert } from 'react-native'

import { respostaDeLogin } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { apiDoPainel, doMes, painelCompleto, PAINEL } from '@/test/painelFalso'
import { definirRede } from '@/test/redeFalsa'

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

afterEach(() => {
  focusManager.setFocused(undefined)
})

const contar = (api: ReturnType<typeof apiDoPainel>) =>
  api.pedidos.filter((pedido) => pedido.rota === PAINEL).length

describe('quando o painel é consultado (RF-168, ADR-025)', () => {
  it('ao abrir, ao voltar ao primeiro plano, na volta da rede e ao puxar para atualizar', async () => {
    const api = apiDoPainel()
    await abrirApp(api)
    await screen.findByRole('header', { name: 'Dezembro de 2026' })
    expect(contar(api)).toBe(1)

    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    await waitFor(() => expect(contar(api)).toBe(2))

    await act(async () => definirRede(false))
    await act(async () => definirRede(true))
    await waitFor(() => expect(contar(api)).toBe(3))

    await act(async () => screen.getByTestId('inicio-rolagem').props.refreshControl.props.onRefresh())
    await waitFor(() => expect(contar(api)).toBe(4))
  })

  it('fica só na memória: depois de sair, nada dele resta para quem entra', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => void botoes?.[1]?.onPress?.())
    const antigo = painelCompleto({ do_mes: doMes({ entradas: '999.00' }) })
    const api = apiDoPainel(antigo, {
      'DELETE /api/v1/acesso/app/sessao/': () => new Response(null, { status: 204 }),
      'POST /api/v1/acesso/app/sessao/': respostaDeLogin(),
    })
    await abrirApp(api)
    expect(await screen.findByText('R$ 999,00')).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }))
    api.rotas[PAINEL] = () => new Promise<Response>(() => undefined)
    await fireEvent.changeText(await screen.findByLabelText('Nome de usuário ou e-mail'), 'ana')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha')
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByText('Olá, Ana Diretora.')).toBeOnTheScreen()
    expect(screen.queryByText('R$ 999,00')).toBeNull()
  })
})
