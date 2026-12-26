import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert, AppState } from 'react-native'

import { apiFalsa, json, semConteudo, sessaoAtual, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa } from '@/test/caixaFalsa'
import { marcaDoClube } from '@/test/marcaFalsa'
import { definirNotificacoes, limparNotificacoes, sistemaFalso } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ENCERRAR = 'DELETE /api/v1/acesso/app/sessao/'
const DE_A = 'cma_de_A'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirNotificacoes({ permissao: 'concedida' })
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => void botoes?.[1]?.onPress?.())
})

afterEach(() => {
  jest.restoreAllMocks()
})

function api(extras: Record<string, Responder>) {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    'POST /api/v1/notificacoes/aparelhos/': semConteudo,
    ...caixaFalsa([]).rotas,
    ...extras,
  })
}

describe('a saída não espera a rede, na tela', () => {
  it('confirmada a saída, a entrada aparece mesmo sem resposta da API', async () => {
    guardado.set('cm.token', DE_A)
    await abrirApp(api({ [ENCERRAR]: () => new Promise<Response>(() => undefined) }))
    await screen.findByText(/^Olá/)

    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }))

    expect(await screen.findByLabelText('Nome de usuário ou e-mail')).toBeOnTheScreen()
    await waitFor(() => expect(sistemaFalso.retirarDaBandeja).toHaveBeenCalled())
  })

  it('na abertura, uma saída já decidida limpa a bandeja e esquece o push', async () => {
    guardado.set('cm.token', DE_A)
    guardado.set('cm.encerramento', DE_A)
    const falsa = api({ [ENCERRAR]: semConteudo })

    await abrirApp(falsa)

    await screen.findByLabelText('Nome de usuário ou e-mail')
    await waitFor(() => expect(sistemaFalso.retirarDaBandeja).toHaveBeenCalled())
    expect(sistemaFalso.esquecerToken).toHaveBeenCalled()
    expect(falsa.pedidos.filter((pedido) => pedido.rota.startsWith('GET /api/v1/notificacoes/'))).toEqual([])
  })

  it('aberto em segundo plano com um encerramento a repetir, a bandeja ainda é limpa', async () => {
    const original = Object.getOwnPropertyDescriptor(AppState, 'currentState')
    Object.defineProperty(AppState, 'currentState', { configurable: true, get: () => 'background' })
    try {
      guardado.set('cm.encerramento', DE_A)
      await abrirApp(api({ [ENCERRAR]: semConteudo }))

      await screen.findByLabelText('Nome de usuário ou e-mail')

      await waitFor(() => expect(sistemaFalso.retirarDaBandeja).toHaveBeenCalled())
    } finally {
      if (original) Object.defineProperty(AppState, 'currentState', original)
    }
  })
})
