// A rede presa: o cliente nativo desiste no prazo, e o app precisa dizer a verdade sobre o que ficou sem
// resposta. As frases dos erros são as do cliente HTTP do Android.
import { act, fireEvent, screen } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { detalheDaSaidaFalso, rotasDoDetalheDaSaida, SAIDA_ID } from '@/test/saidasELancamentosFalso'

import { criarClientes, resultado } from './cliente'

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
const SEM_SERVIDOR = 'Não foi possível falar com o servidor. Confira a sua conexão.'
const PRAZO = 'fetch failed: java.net.SocketTimeoutException: timeout'
const NAO_CONECTOU =
  'fetch failed: java.net.SocketTimeoutException: failed to connect to localhost/127.0.0.1 (port 8000) ' +
  'from /10.0.2.16 (port 40000) after 15000ms'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const falhar =
  (frase: string): Responder =>
  () =>
    Promise.reject(new Error(frase))

describe('o código do erro', () => {
  const clientes = (frase: string) =>
    criarClientes({
      endereco: 'http://localhost:8000',
      lerToken: () => 'cma_token',
      aoNaoAutenticado: () => undefined,
      fetch: () => Promise.reject(new Error(frase)),
    })
  const escrever = ({ logada }: ReturnType<typeof clientes>) =>
    resultado(logada.POST('/api/v1/notificacoes/ler-todas/'))
  const ler = ({ logada }: ReturnType<typeof clientes>) =>
    resultado(logada.GET('/api/v1/notificacoes/resumo/'))

  it.each([
    PRAZO,
    'fetch failed: java.net.SocketException: Connection reset',
    'fetch failed: java.io.IOException: unexpected end of stream on http://localhost:8000/...',
  ])('a escrita sem resposta pode ter sido gravada: %s', async (frase) => {
    await expect(escrever(clientes(frase))).rejects.toMatchObject({ codigo: 'ESCRITA_SEM_RESPOSTA' })
  })

  it.each([
    NAO_CONECTOU,
    'fetch failed: java.net.UnknownHostException: Unable to resolve host "api.exemplo"',
    'Network request failed',
  ])('sem conexão, nada saiu: %s', async (frase) => {
    await expect(escrever(clientes(frase))).rejects.toMatchObject({ codigo: 'NETWORK_ERROR' })
  })

  it('a leitura que estoura o prazo é só falta de resposta', async () => {
    await expect(ler(clientes(PRAZO))).rejects.toMatchObject({ codigo: 'NETWORK_ERROR' })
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

it.each([
  [PRAZO, PODE_TER_IDO],
  [NAO_CONECTOU, SEM_SERVIDOR],
])('a escrita sem chave diz o que se sabe, e não sai de novo sozinha', async (frase, texto) => {
  const QUESTIONAR = `POST ${F}/cobrancas/${COBRANCA.id}/questionar/`
  const api = await abrirEm(
    {
      [`GET ${F}/cobrancas/${COBRANCA.id}/`]: () => json(200, COBRANCA),
      [`GET ${F}/cobrancas/${COBRANCA.id}/historico/`]: () => json(200, []),
      [QUESTIONAR]: falhar(frase),
    },
    `/cobranca/${COBRANCA.id}`,
  )
  await fireEvent.press(await screen.findByTestId('acao-cobranca-questionar'))
  await fireEvent.changeText(screen.getByLabelText('Justificativa'), 'Já paguei')
  await confirmar()

  expect(await screen.findByText(texto)).toBeOnTheScreen()
  expect(screen.getByLabelText('Justificativa')).toHaveDisplayValue('Já paguei')
  await act(async () => void (await jest.advanceTimersByTimeAsync(120_000)))
  expect(api.pedidos.filter(({ rota }) => rota === QUESTIONAR)).toHaveLength(1)
})

it('a escrita com chave diz que pode repetir, e a nova tentativa leva a mesma chave', async () => {
  const DEVOLVER = `POST ${F}/saidas/${SAIDA_ID}/devolucoes/`
  const api = await abrirEm(
    {
      ...rotasDoDetalheDaSaida(
        detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes: ['devolver_sobra'] }),
      ),
      [DEVOLVER]: falhar(PRAZO),
    },
    `/saida/${SAIDA_ID}`,
  )
  await fireEvent.press(await screen.findByRole('button', { name: 'Devolver sobra' }))
  await fireEvent.changeText(screen.getByLabelText('Valor devolvido (R$)'), '50')
  await confirmar()
  expect(await screen.findByText(/se o envio já tiver sido gravado, ele não se repete/)).toBeOnTheScreen()

  api.rotas[DEVOLVER] = () => json(201, {})
  await confirmar()
  await screen.findByText('Devolução registrada.')
  const chaves = api.fetch.mock.calls
    .map(([pedido]) => pedido)
    .filter((pedido) => pedido.method === 'POST' && pedido.url.includes('/devolucoes/'))
    .map((pedido) => pedido.headers.get('Idempotency-Key'))
  expect(chaves).toHaveLength(2)
  expect(chaves[0]).toBeTruthy()
  expect(chaves[1]).toBe(chaves[0])
})
