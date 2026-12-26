// O que cada resposta prova sobre os envios que ficaram sem resposta. Só a recusa da própria rota, e só para
// aquele conteúdo, diz que nada foi gravado; o resto mantém a chave, para a API não criar outro (ADR-030).
import { renderHook } from '@testing-library/react-native'

import { resultado } from '@/api/cliente'
import { ErroDaApi, erroDeRede } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'
import { apiFalsa, erroDaApi, json } from '@/test/apiFalsa'
import { armazenamentoSeguroFalso } from '@/test/armazenamentoFalso'
import { criarProvedores } from '@/test/provedores'

import { useChaveDeEnvio } from './useChaveDeEnvio'

let mockGeradas = 0
jest.mock('expo-crypto', () => ({ randomUUID: () => `chave-${++mockGeradas}` }))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)

beforeEach(() => {
  mockGeradas = 0
})

afterEach(() => {
  jest.restoreAllMocks()
})

const CERTO = ['entrada', { valor: '150.00' }]
const ERRADO = ['entrada', { valor: '0.00' }]
const OUTRO = ['entrada', { valor: '90.00' }]

const recusa = (status: number, codigo: string) => new ErroDaApi(status, codigo, 'Recusado.')

const ANTES_DA_CHAVE = [
  [401, 'NOT_AUTHENTICATED'],
  [403, 'PERMISSION_DENIED'],
  [403, 'CSRF_FAILED'],
  [429, 'MUITAS_TENTATIVAS'],
] as const

const DA_PROPRIA_ROTA = [
  [400, 'VALIDATION_ERROR'],
  [409, 'ENVIO_JA_REGISTRADO'],
  [422, 'VALOR_INVALIDO'],
] as const

async function comGuardador() {
  const { result } = await renderHook(() => useChaveDeEnvio())
  /** Envia e devolve a chave usada, com sucesso ou com a falha pedida. */
  return async (conteudo: unknown[], falha?: Error) => {
    let usada = ''
    const envio = result.current(conteudo, async (cabecalho) => {
      usada = cabecalho['Idempotency-Key']
      if (falha) throw falha
    })
    if (falha) await expect(envio).rejects.toBeInstanceOf(Error)
    else await envio
    return usada
  }
}

it.each(ANTES_DA_CHAVE)('%i %s depois de uma queda mantém a chave', async (status, codigo) => {
  const enviar = await comGuardador()

  const primeira = await enviar(CERTO, erroDeRede())

  expect(await enviar(CERTO, recusa(status, codigo))).toBe(primeira)
  expect(await enviar(CERTO)).toBe(primeira)
})

it.each(ANTES_DA_CHAVE)('%i %s sem queda antes também mantém a chave', async (status, codigo) => {
  const enviar = await comGuardador()

  const primeira = await enviar(CERTO, recusa(status, codigo))

  expect(await enviar(CERTO)).toBe(primeira)
})

it.each(DA_PROPRIA_ROTA)('%i %s solta só a chave do conteúdo recusado', async (status, codigo) => {
  const enviar = await comGuardador()

  const primeira = await enviar(CERTO, erroDeRede())
  const recusada = await enviar(ERRADO, recusa(status, codigo))

  expect(recusada).not.toBe(primeira)
  expect(await enviar(ERRADO, erroDeRede())).not.toBe(recusada)
  expect(await enviar(CERTO)).toBe(primeira)
})

it('cada envio sem resposta guarda a sua chave', async () => {
  const enviar = await comGuardador()

  const primeira = await enviar(CERTO, erroDeRede())
  const segunda = await enviar(OUTRO, erroDeRede())

  expect(segunda).not.toBe(primeira)
  expect(await enviar(CERTO, erroDeRede())).toBe(primeira)
  expect(await enviar(OUTRO, erroDeRede())).toBe(segunda)
})

it('o sucesso solta todas: qualquer conteúdo leva chave nova', async () => {
  const enviar = await comGuardador()
  const rodada = async () => [
    await enviar(CERTO, erroDeRede()),
    await enviar(ERRADO, erroDeRede()),
    await enviar(OUTRO),
  ]

  const chaves = [...(await rodada()), ...(await rodada())]

  expect(new Set(chaves).size).toBe(6)
})

it('dois envios iguais no mesmo instante levam a mesma chave', async () => {
  const enviar = await comGuardador()

  const [primeira, segunda] = await Promise.all([enviar(CERTO), enviar(structuredClone(CERTO))])

  expect(primeira).toBeTruthy()
  expect(segunda).toBe(primeira)
})

it('a chave só sai no cabeçalho: nem log, nem rota, nem corpo, nem erro, nem armazenamento', async () => {
  const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((nivel) =>
    jest.spyOn(console, nivel).mockImplementation(() => undefined),
  )
  const pedidos: { url: string; corpo: string; chave: string | null }[] = []
  const api = apiFalsa()
  api.fetch.mockImplementation(async (pedido: Request) => {
    if (pedido.method !== 'POST') throw new TypeError('Network request failed')
    const corpo = await pedido.clone().text()
    pedidos.push({ url: pedido.url, corpo, chave: pedido.headers.get('Idempotency-Key') })
    if (pedidos.length === 1) throw new TypeError('Network request failed')
    return pedidos.length === 2 ? erroDaApi(403, 'PERMISSION_DENIED')() : json(201, { id: '1' })
  })
  const { Provedores } = criarProvedores(api)
  const usar = () => ({ api: useApi(), comChave: useChaveDeEnvio() })
  const { result } = await renderHook(usar, { wrapper: Provedores })
  const enviar = () =>
    result.current.comChave(['repetir', '1'], (header) =>
      resultado(
        result.current.api.logada.POST('/api/v1/relatorios/pedidos/{pedido_id}/repetir/', {
          params: { path: { pedido_id: '1' }, header },
        }),
      ),
    )
  const falha = () => enviar().catch((erro: unknown) => erro)

  const falhas = [await falha(), await falha()]
  await enviar()

  expect(pedidos.map((pedido) => pedido.chave)).toEqual(['chave-1', 'chave-1', 'chave-1'])
  const foraDoCabecalho = JSON.stringify([
    pedidos.map(({ url, corpo }) => [url, corpo]),
    falhas.map((erro) => [String(erro), erro]),
    logs.map((log) => log.mock.calls.map(String)),
    armazenamentoSeguroFalso.setItemAsync.mock.calls,
  ])
  expect(foraDoCabecalho).not.toContain('chave-')
})
