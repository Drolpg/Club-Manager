import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import {
  apiFalsa,
  erroDaApi,
  json,
  respostaDeLogin,
  semConteudo,
  sessaoAtual,
  USUARIO_B,
  type Responder,
} from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { marcaDoClube } from '@/test/marcaFalsa'
import { definirNotificacoes, limparNotificacoes, sistemaFalso } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ENCERRAR = 'DELETE /api/v1/acesso/app/sessao/'
const REGISTRO = 'POST /api/v1/notificacoes/aparelhos/'
const DE_A = notificacao({ titulo: 'Aviso de A' })
const DE_B = notificacao({ titulo: 'Aviso de B' })

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirNotificacoes({ permissao: 'concedida' })
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => void botoes?.[1]?.onPress?.())
})

afterEach(() => {
  jest.restoreAllMocks()
})

// A caixa e o número respondem pela pessoa do token de cada pedido.
function api(extras: Record<string, Responder> = {}) {
  const deA = caixaFalsa([DE_A]).rotas
  const deB = caixaFalsa([DE_B]).rotas
  const porPessoa =
    (rota: string): Responder =>
    (pedido) =>
      (pedido.headers.get('Authorization') === 'Bearer cma_de_B' ? deB : deA)[rota]!(pedido)
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    'POST /api/v1/acesso/app/sessao/': respostaDeLogin(USUARIO_B, 'cma_de_B'),
    [ENCERRAR]: semConteudo,
    [REGISTRO]: semConteudo,
    'GET /api/v1/notificacoes/resumo/': porPessoa('GET /api/v1/notificacoes/resumo/'),
    'GET /api/v1/notificacoes/': porPessoa('GET /api/v1/notificacoes/'),
    ...extras,
  })
}

async function abrirCaixaDeA(falsa: ReturnType<typeof apiFalsa>) {
  guardado.set('cm.token', 'cma_de_A')
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(screen.getByRole('tab', { name: /^Notificações/ }))
  await screen.findByText('Aviso de A')
}

async function sair() {
  await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
  await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }))
  await screen.findByLabelText('Nome de usuário ou e-mail')
}

describe('saída com o push', () => {
  it('ao sair, a bandeja é limpa, o token de push é esquecido e a caixa e o número somem', async () => {
    const falsa = api()
    await abrirCaixaDeA(falsa)
    await sair()
    await waitFor(() => expect(sistemaFalso.retirarDaBandeja).toHaveBeenCalledTimes(1))
    expect(sistemaFalso.esquecerToken).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Aviso de A')).toBeNull()
    expect(screen.queryByRole('tab', { name: /^Notificações/ })).toBeNull()
  })

  it('a sessão que termina por 401 também limpa a bandeja e esquece o token de push', async () => {
    let recusar = false
    const deA = caixaFalsa([DE_A]).rotas
    const falsa = api({
      'GET /api/v1/notificacoes/': (pedido) =>
        recusar ? erroDaApi(401, 'NOT_AUTHENTICATED')() : deA['GET /api/v1/notificacoes/']!(pedido),
    })
    await abrirCaixaDeA(falsa)
    recusar = true
    await act(async () => {
      screen.getByTestId('caixa-lista').props.refreshControl.props.onRefresh()
    })
    expect(await screen.findByText('Sua sessão terminou. Entre de novo.')).toBeOnTheScreen()
    await waitFor(() => expect(sistemaFalso.retirarDaBandeja).toHaveBeenCalledTimes(1))
    expect(sistemaFalso.esquecerToken).toHaveBeenCalledTimes(1)
  })

  it('a sessão guardada recusada na abertura também limpa a bandeja e esquece o token de push', async () => {
    guardado.set('cm.token', 'cma_de_A')
    const falsa = api({ 'GET /api/v1/acesso/app/sessao/': erroDaApi(401, 'NOT_AUTHENTICATED') })
    await abrirApp(falsa)
    expect(await screen.findByText('Sua sessão terminou. Entre de novo.')).toBeOnTheScreen()
    await waitFor(() => expect(sistemaFalso.retirarDaBandeja).toHaveBeenCalledTimes(1))
    expect(sistemaFalso.esquecerToken).toHaveBeenCalledTimes(1)
  })

  it('A sai e B entra: B não vê nada de A e o registro do push é feito para a sessão de B', async () => {
    const falsa = api()
    await abrirCaixaDeA(falsa)
    await waitFor(() => expect(falsa.pedidos.some((pedido) => pedido.rota === REGISTRO)).toBe(true))
    await sair()
    await fireEvent.changeText(screen.getByLabelText('Nome de usuário ou e-mail'), 'bruno')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-secreta')
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
    await screen.findByText('Olá, Bruno.')
    await fireEvent.press(screen.getByRole('tab', { name: /^Notificações/ }))
    expect(await screen.findByText('Aviso de B')).toBeOnTheScreen()
    expect(screen.queryByText('Aviso de A')).toBeNull()
    const registros = falsa.pedidos.filter((pedido) => pedido.rota === REGISTRO)
    await waitFor(() => expect(registros.length).toBeGreaterThan(0))
    expect(falsa.pedidos.filter((pedido) => pedido.rota === REGISTRO).at(-1)?.autorizacao).toBe(
      'Bearer cma_de_B',
    )
  })

  it('sem rede, sair esquece o token e a bandeja na hora; com a rede de volta, repete tudo', async () => {
    const falsa = api()
    await abrirCaixaDeA(falsa)
    falsa.desligarRede()
    await act(async () => {
      definirRede(false)
    })
    await sair()
    await waitFor(() => expect(sistemaFalso.esquecerToken).toHaveBeenCalledTimes(1))
    expect(sistemaFalso.retirarDaBandeja).toHaveBeenCalledTimes(1)
    expect(guardado.get('cm.encerramento')).toBe('cma_de_A')
    const depoisDaSaida = falsa.pedidos.length
    falsa.ligarRede()
    await act(async () => {
      definirRede(true)
    })
    await waitFor(() => expect(guardado.has('cm.encerramento')).toBe(false))
    expect(sistemaFalso.esquecerToken).toHaveBeenCalledTimes(2)
    expect(sistemaFalso.retirarDaBandeja).toHaveBeenCalledTimes(2)
    const comOToken = falsa.pedidos.slice(depoisDaSaida).filter((p) => p.autorizacao === 'Bearer cma_de_A')
    expect(comOToken.map((pedido) => pedido.rota)).toEqual([ENCERRAR])
  })

  it('com um encerramento pendente, a abertura o repete, esquece o token e limpa a bandeja', async () => {
    guardado.set('cm.encerramento', 'cma_de_A')
    const falsa = api()
    await abrirApp(falsa)
    await screen.findByLabelText('Nome de usuário ou e-mail')
    await waitFor(() => expect(guardado.has('cm.encerramento')).toBe(false))
    expect(falsa.pedidos.find((pedido) => pedido.rota === ENCERRAR)?.autorizacao).toBe('Bearer cma_de_A')
    expect(sistemaFalso.esquecerToken).toHaveBeenCalledTimes(1)
    expect(sistemaFalso.retirarDaBandeja).toHaveBeenCalledTimes(1)
  })
})
