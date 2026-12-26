import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarGuardador } from './api/chaveDeEnvio'
import { apiGet, apiPost, apiPostComChave, apiPostForm, apiPostFormComChave } from './api/client'
import { simularApi } from './test/api'
import { COMO_ADMIN, detalheDaCobranca } from './test/dados'
import { abrirComEndereco } from './test/navegar'

// Um pedido sem resposta não segura a tela para sempre. O prazo é o do navegador: o teste só o antecipa.

const PODE_TER_SIDO_FEITA =
  'O servidor não respondeu, e a ação pode ter sido feita. Veja a situação atual antes de repetir.'

let prazos: { ms: number; esgotar: () => void }[]

beforeEach(() => {
  prazos = []
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const controle = new AbortController()
    prazos.push({ ms, esgotar: () => controle.abort(new DOMException('prazo', 'TimeoutError')) })
    return controle.signal
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A API que aceita o pedido e nunca responde: só o prazo termina a espera, como no `fetch` de verdade. */
function semResposta() {
  const chaves: (string | null)[] = []
  const nunca = vi.fn(
    (_url: string, init: RequestInit) =>
      new Promise<Response>((_, rejeitar) => {
        chaves.push(new Headers(init.headers).get('Idempotency-Key'))
        init.signal?.addEventListener('abort', () => rejeitar(init.signal?.reason))
      }),
  )
  vi.stubGlobal('fetch', nunca)
  return chaves
}

async function noPrazo(pedido: Promise<unknown>) {
  const falha = pedido.catch((motivo: unknown) => motivo)
  await vi.waitFor(() => expect(prazos.length).toBeGreaterThan(0))
  prazos.splice(0).forEach(({ esgotar }) => esgotar())
  return falha
}

describe('prazo dos pedidos', () => {
  it('60 segundos, e 150 com arquivo', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')))
    const comArquivo = new FormData()
    comArquivo.set('comprovante', new File(['x'], 'recibo.pdf'))
    const semArquivo = new FormData()
    semArquivo.set('texto', 'x')
    await apiGet('/a/')
    await apiPost('/a/')
    await apiPostForm('/a/', semArquivo)
    await apiPostForm('/a/', comArquivo)
    expect(prazos.map(({ ms }) => ms)).toEqual([60_000, 60_000, 60_000, 150_000])
  })

  it('a leitura conta como falta de rede; a escrita sem chave pode ter sido gravada', async () => {
    semResposta()
    expect(await noPrazo(apiGet('/a/'))).toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
    expect(await noPrazo(apiPost('/a/'))).toMatchObject({ status: 0, code: 'ACAO_SEM_RESPOSTA' })
  })

  it('o corpo que para de chegar também tem prazo, e não passa por sucesso vazio', async () => {
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      const corpo = new ReadableStream({
        start: (controle) => init.signal?.addEventListener('abort', () => controle.error(init.signal?.reason)),
      })
      return new Response(corpo, { status: 200 })
    })
    expect(await noPrazo(apiGet('/a/'))).toMatchObject({ code: 'NETWORK_ERROR' })
    expect(await noPrazo(apiPost('/a/'))).toMatchObject({ code: 'ACAO_SEM_RESPOSTA' })
  })

  it('com chave, a nova tentativa repete a mesma, também com arquivo', async () => {
    const chaves = semResposta()
    const guardador = criarGuardador()
    const falha = await noPrazo(apiPostComChave(guardador, '/a/', { valor: '1.00' }))
    expect(falha).toMatchObject({ code: 'ENVIO_SEM_RESPOSTA', comChave: true })
    await noPrazo(apiPostComChave(guardador, '/a/', { valor: '1.00' }))
    expect(chaves[0]).toBeTruthy()
    expect(chaves[1]).toBe(chaves[0])

    const formulario = new FormData()
    formulario.set('arquivo', new File(['x'], 'cotacao.pdf'))
    const doArquivo = criarGuardador()
    await noPrazo(apiPostFormComChave(doArquivo, '/b/', formulario))
    await noPrazo(apiPostFormComChave(doArquivo, '/b/', formulario))
    expect(chaves[3]).toBe(chaves[2])
  })

  it('na tela, a ação que estourou o prazo diz que pode ter sido feita e guarda o texto', async () => {
    simularApi({
      ...COMO_ADMIN,
      'GET /financeiro/cobrancas/c-1/': detalheDaCobranca('c-1', { acoes: ['isentar'] }),
      'GET /financeiro/cobrancas/c-1/historico/': [],
    })
    const responder = fetch
    vi.stubGlobal('fetch', (url: string, init: RequestInit = {}) =>
      init.method === 'POST'
        ? new Promise((_, rejeitar) => {
            init.signal?.addEventListener('abort', () => rejeitar(init.signal?.reason))
          })
        : responder(url, init),
    )
    abrirComEndereco('/cobrancas/c-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Isentar' }))
    await userEvent.type(screen.getByLabelText('Justificativa'), 'Conferido')
    prazos.length = 0
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(prazos).toHaveLength(1))
    await act(async () => prazos[0].esgotar())
    expect(await screen.findByText(PODE_TER_SIDO_FEITA)).toBeInTheDocument()
    expect(screen.getByLabelText('Justificativa')).toHaveValue('Conferido')
  })
})
