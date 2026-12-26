// A escrita que saiu do aparelho e ficou sem uma resposta da API: ninguém sabe se foi gravada. As frases são
// as do cliente HTTP do Android (OkHttp 4.9.2), como o fetch do Expo as entrega.
import { act, fireEvent, screen } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { detalheDaSaidaFalso, rotasDoDetalheDaSaida, SAIDA_ID } from '@/test/saidasELancamentosFalso'

import { criarClientes, resultado } from './cliente'
import { arquivoSumiu } from './erros'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }))

const F = '/api/v1/financeiro'
const COBRANCA = detalheDaCobranca({ acoes: ['questionar'] })
const PODE_TER_IDO =
  'O servidor não respondeu, e o que você enviou pode ter sido gravado. Atualize a tela e confira antes ' +
  'de tentar de novo.'
const NAO_SE_REPETE =
  'O servidor não respondeu. Pode tentar de novo: se o envio já tiver sido gravado, ele não se repete.'
const HTML = '<html><body>502 Bad Gateway</body></html>'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const semEnvelope =
  (status: number, corpo: string | null = HTML): Responder =>
  () =>
    new Response(corpo, { status })

// Os cabeçalhos chegaram, e a conexão caiu no meio do corpo.
const corpoCortado =
  (status: number): Responder =>
  () => {
    const resposta = json(status, {})
    const cair = () => Promise.reject(new Error('java.net.ProtocolException: unexpected end of stream'))
    return Object.assign(resposta, { text: cair, json: cair })
  }

describe('o código do erro', () => {
  const cliente = (responder: Responder) =>
    criarClientes({
      endereco: 'http://localhost:8000',
      lerToken: () => 'cma_token',
      aoNaoAutenticado: () => undefined,
      fetch: async (pedido) => responder(pedido),
    }).logada
  const escrever = (responder: Responder) =>
    resultado(cliente(responder).POST('/api/v1/notificacoes/ler-todas/'))
  const ler = (responder: Responder) => resultado(cliente(responder).GET('/api/v1/notificacoes/resumo/'))
  const falhar =
    (falha: Error): Responder =>
    () =>
      Promise.reject(falha)

  it.each([
    'okhttp3.internal.http2.StreamResetException: stream was reset: INTERNAL_ERROR',
    'okhttp3.internal.http2.StreamResetException: stream was reset: CANCEL',
    'okhttp3.internal.http2.ConnectionShutdownException',
    'java.io.IOException: stream closed',
    'java.io.IOException: closed',
    'java.net.ProtocolException: Unexpected status line: <html>',
    'java.net.SocketException: Socket closed',
    'java.net.SocketException: Software caused connection abort',
    'java.net.SocketException: Broken pipe',
    'java.io.EOFException: \\n not found: limit=0 content=…',
    'javax.net.ssl.SSLException: Read error: ssl=0x7: I/O error during system call',
    'java.io.IOException: uma frase que o app ainda não conhece',
  ])('pode ter sido gravada: %s', async (frase) => {
    const falha = falhar(new Error(`fetch failed: ${frase}`))
    await expect(escrever(falha)).rejects.toMatchObject({ codigo: 'ESCRITA_SEM_RESPOSTA' })
    await expect(ler(falha)).rejects.toMatchObject({ codigo: 'NETWORK_ERROR' })
  })

  it.each([
    'java.net.ConnectException: Failed to connect to localhost/127.0.0.1:8000',
    'java.net.NoRouteToHostException: No route to host',
    'java.net.UnknownHostException: Unable to resolve host "api.exemplo": No address associated',
    'java.net.UnknownServiceException: CLEARTEXT communication to api.exemplo not permitted',
    'javax.net.ssl.SSLHandshakeException: Trust anchor for certification path not found.',
    'javax.net.ssl.SSLPeerUnverifiedException: Hostname api.exemplo not verified',
  ])('não chegou a sair: %s', async (frase) => {
    const falha = falhar(new Error(`fetch failed: ${frase}`))
    await expect(escrever(falha)).rejects.toMatchObject({ codigo: 'NETWORK_ERROR' })
  })

  it('o arquivo que sumiu antes do envio continua com o seu erro', async () => {
    await expect(escrever(falhar(arquivoSumiu()))).rejects.toMatchObject({ codigo: 'ARQUIVO_SUMIU' })
  })

  it.each([
    ['500 em HTML', semEnvelope(500)],
    ['502 do proxy', semEnvelope(502)],
    ['502 sem corpo', semEnvelope(502, null)],
    ['503 sem envelope', semEnvelope(503, '{"detail":"fora do ar"}')],
    ['504 do proxy', semEnvelope(504)],
  ])('pode ter sido gravada: %s', async (_caso, responder) => {
    await expect(escrever(responder)).rejects.toMatchObject({ codigo: 'ESCRITA_SEM_RESPOSTA' })
    await expect(ler(responder)).rejects.toMatchObject({ codigo: 'UNEXPECTED_RESPONSE' })
  })

  it.each([
    ['o corpo cortado de um 201', corpoCortado(201)],
    ['o corpo cortado de um 502', corpoCortado(502)],
    ['um 200 que não é da API', semEnvelope(200)],
  ])('pode ter sido gravada: %s', async (_caso, responder) => {
    await expect(escrever(responder)).rejects.toMatchObject({ codigo: 'ESCRITA_SEM_RESPOSTA' })
    await expect(ler(responder)).rejects.toMatchObject({ codigo: 'NETWORK_ERROR' })
  })

  it.each([
    [503, 'INDISPONIVEL'],
    [500, 'INTERNAL_ERROR'],
    [422, 'VALOR_INVALIDO'],
    [401, 'NOT_AUTHENTICATED'],
  ])('a recusa da API, com envelope, segue como veio: %i %s', async (status, codigo) => {
    const recusa = erroDaApi(status, codigo, 'Da API.', { campo: ['x'] })
    const esperado = { status, codigo, message: 'Da API.', detalhes: { campo: ['x'] } }
    await expect(escrever(recusa)).rejects.toMatchObject(esperado)
  })

  it('a recusa do proxy a um arquivo grande não é resposta desconhecida', async () => {
    await expect(escrever(semEnvelope(413))).rejects.toMatchObject({ codigo: 'UNEXPECTED_RESPONSE' })
  })

  it('a resposta boa chega inteira, com e sem corpo', async () => {
    await expect(escrever(() => json(201, { id: 'a' }))).resolves.toEqual({ id: 'a' })
    await expect(escrever(() => new Response(null, { status: 204 }))).resolves.toBeUndefined()
  })
})

async function abrirEm(rotas: Record<string, Responder>, destino: string) {
  const api = apiFinanceiroFalsa(rotasBaseFinanceiro(rotas))
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino as Href))
  return api
}
const confirmar = () => fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

it('sem chave, o 502 do proxy avisa que pode ter sido gravado, e o texto fica', async () => {
  const QUESTIONAR = `POST ${F}/cobrancas/${COBRANCA.id}/questionar/`
  const api = await abrirEm(
    {
      [`GET ${F}/cobrancas/${COBRANCA.id}/`]: () => json(200, COBRANCA),
      [`GET ${F}/cobrancas/${COBRANCA.id}/historico/`]: () => json(200, []),
      [QUESTIONAR]: semEnvelope(502),
    },
    `/cobranca/${COBRANCA.id}`,
  )
  await fireEvent.press(await screen.findByTestId('acao-cobranca-questionar'))
  await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Já paguei')
  await confirmar()

  expect(await screen.findByText(PODE_TER_IDO)).toBeOnTheScreen()
  expect(screen.getByLabelText('Justificativa')).toHaveDisplayValue('Já paguei')
  expect(api.pedidos.filter(({ rota }) => rota === QUESTIONAR)).toHaveLength(1)
})

it('com chave, a nova tentativa depois do 502 e da conexão desfeita leva a mesma chave', async () => {
  const DEVOLVER = `POST ${F}/saidas/${SAIDA_ID}/devolucoes/`
  const api = await abrirEm(
    {
      ...rotasDoDetalheDaSaida(
        detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes: ['devolver_sobra'] }),
      ),
      [DEVOLVER]: semEnvelope(502),
    },
    `/saida/${SAIDA_ID}`,
  )
  await fireEvent.press(await screen.findByRole('button', { name: 'Devolver sobra' }))
  await fireEvent.changeText(screen.getByLabelText('Valor devolvido (R$)'), '50')
  await confirmar()
  expect(await screen.findByText(NAO_SE_REPETE)).toBeOnTheScreen()

  api.rotas[DEVOLVER] = () =>
    Promise.reject(new Error('fetch failed: okhttp3.internal.http2.ConnectionShutdownException'))
  await confirmar()
  expect(await screen.findByText(NAO_SE_REPETE)).toBeOnTheScreen()

  api.rotas[DEVOLVER] = () => json(201, {})
  await confirmar()
  await screen.findByText('Devolução registrada.')
  const chaves = api.fetch.mock.calls
    .map(([pedido]) => pedido)
    .filter((pedido) => pedido.method === 'POST' && pedido.url.includes('/devolucoes/'))
    .map((pedido) => pedido.headers.get('Idempotency-Key'))
  expect(chaves).toHaveLength(3)
  expect(chaves[0]).toBeTruthy()
  expect(new Set(chaves).size).toBe(1)
})
