import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { apiFalsa, json, respostaDeLogin, semConteudo } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { armazenamentoSeguroFalso, guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { marcaDoClube } from '@/test/marcaFalsa'
import {
  definirNotificacoes,
  limparNotificacoes,
  tocarNoAviso,
  trocarToken,
} from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const TOKEN_DE_PUSH = 'fcm-token-de-push-secreto'
const TOKEN_TROCADO = 'fcm-token-trocado-secreto'
const SEGREDOS = /fcm-token-|cma_token_novo/
const AVISO = notificacao({ titulo: 'Papel de administrador' })

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirNotificacoes({ permissao: 'concedida', token: TOKEN_DE_PUSH })
})

afterEach(() => {
  jest.restoreAllMocks()
})

function espiarConsole() {
  const metodos = ['log', 'info', 'warn', 'error', 'debug'] as const
  return metodos.map((metodo) => jest.spyOn(console, metodo))
}

describe('segurança da caixa e do push', () => {
  it('registro, troca, toque e saída sem rede não deixam token em log, URL ou armazenamento', async () => {
    const espioes = espiarConsole()
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => void botoes?.[1]?.onPress?.())
    const api = apiFalsa({
      'GET /api/v1/marca/': marcaDoClube(),
      'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
      'POST /api/v1/acesso/app/sessao/': respostaDeLogin(),
      'DELETE /api/v1/acesso/app/sessao/': semConteudo,
      'POST /api/v1/notificacoes/aparelhos/': semConteudo,
      ...caixaFalsa([AVISO]).rotas,
    })
    await abrirApp(api)
    await fireEvent.changeText(await screen.findByLabelText('Nome de usuário ou e-mail'), 'ana')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-secreta')
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
    await screen.findByText(/^Olá/)
    await act(async () => trocarToken(TOKEN_TROCADO))
    await waitFor(() =>
      expect(api.pedidos.filter((pedido) => pedido.rota.endsWith('/aparelhos/'))).toHaveLength(2),
    )
    await act(async () => tocarNoAviso(AVISO.id))
    await screen.findByText('Este item ainda não abre no app.')
    api.desligarRede()
    await act(async () => definirRede(false))
    await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }))
    await screen.findByLabelText('Nome de usuário ou e-mail')
    expect(guardado.get('cm.encerramento')).toBe('cma_token_novo')

    expect(JSON.stringify(espioes.flatMap((espiao) => espiao.mock.calls))).not.toMatch(SEGREDOS)
    expect(api.pedidos.some((pedido) => /\?.*(token|fcm)/i.test(pedido.rota))).toBe(false)
    const registros = api.pedidos.filter((pedido) => pedido.rota.endsWith('/aparelhos/'))
    expect(registros.map((pedido) => pedido.corpo)).toEqual([
      { token_de_push: TOKEN_DE_PUSH, plataforma: 'ANDROID' },
      { token_de_push: TOKEN_TROCADO, plataforma: 'ANDROID' },
    ])
    const corposDeOutrasRotas = api.pedidos.filter((pedido) => !pedido.rota.endsWith('/aparelhos/'))
    expect(JSON.stringify(corposDeOutrasRotas)).not.toMatch(/fcm-token-/)
    const gravacoes = armazenamentoSeguroFalso.setItemAsync.mock.calls
    expect(new Set(gravacoes.map(([chave]) => chave))).toEqual(
      new Set(['cm.instalacao', 'cm.token', 'cm.encerramento']),
    )
    expect(JSON.stringify(gravacoes)).not.toMatch(/fcm-token-/)
  })
})
