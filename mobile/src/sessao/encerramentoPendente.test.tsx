import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { ProvedorDaApi } from '@/api/ProvedorDaApi'
import {
  apiFalsa,
  erroDaApi,
  respostaDeLogin,
  semConteudo,
  sessaoAtual,
  USUARIO_B,
  type Responder,
} from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { definirRede } from '@/test/redeFalsa'

import { ProvedorDeSessao, useSessao } from './ProvedorDeSessao'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('expo-device', () => ({ modelName: 'Pixel 8' }))
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-0000000000d4' }))
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

const ENCERRAR = 'DELETE /api/v1/acesso/app/sessao/'

beforeEach(() => {
  limparArmazenamento()
})

async function montar(api: ReturnType<typeof apiFalsa>) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  function Provedores({ children }: { children: ReactNode }) {
    return (
      <ProvedorDaApi endereco="http://localhost:8000" fetch={api.fetch}>
        <QueryClientProvider client={cliente}>
          <ProvedorDeSessao>{children}</ProvedorDeSessao>
        </QueryClientProvider>
      </ProvedorDaApi>
    )
  }
  return renderHook(() => useSessao(), { wrapper: Provedores })
}

function encerramentos(api: ReturnType<typeof apiFalsa>) {
  return api.pedidos.filter((pedido) => pedido.rota === ENCERRAR)
}

async function dentroESair(rotas: Record<string, Responder>, semRede = false) {
  guardado.set('cm.token', 'cma_de_A')
  const api = apiFalsa({ 'GET /api/v1/acesso/app/sessao/': sessaoAtual(), ...rotas })
  const tela = await montar(api)
  await waitFor(() => expect(tela.result.current.estado).toBe('DENTRO'))
  if (semRede) api.desligarRede()
  await act(async () => tela.result.current.sair())
  return { api, ...tela }
}

describe('encerramento pendente da saída sem confirmação da API', () => {
  it('a saída sem rede guarda o token só como encerramento pendente e apaga o token da sessão', async () => {
    const { result } = await dentroESair({ [ENCERRAR]: semConteudo }, true)
    expect(result.current.estado).toBe('FORA')
    expect(guardado.has('cm.token')).toBe(false)
    expect(guardado.get('cm.encerramento')).toBe('cma_de_A')
  })

  it('a saída com erro da API também guarda o pendente', async () => {
    await dentroESair({ [ENCERRAR]: erroDaApi(500, 'ERRO_INTERNO') })
    expect(guardado.get('cm.encerramento')).toBe('cma_de_A')
  })

  it.each([
    ['sucesso', semConteudo],
    ['401', erroDaApi(401, 'NOT_AUTHENTICATED')],
  ])('a saída com %s não guarda o pendente', async (_caso, resposta) => {
    await dentroESair({ [ENCERRAR]: resposta })
    expect(guardado.has('cm.encerramento')).toBe(false)
  })

  it('na abertura, repete o encerramento pela instância aberta com o token pendente; 2xx apaga', async () => {
    guardado.set('cm.encerramento', 'cma_de_A')
    const api = apiFalsa({ [ENCERRAR]: semConteudo })
    const { result } = await montar(api)
    await waitFor(() => expect(encerramentos(api)).toHaveLength(1))
    expect(encerramentos(api)[0]?.autorizacao).toBe('Bearer cma_de_A')
    await waitFor(() => expect(guardado.has('cm.encerramento')).toBe(false))
    expect(result.current.estado).toBe('FORA')
  })

  it('o 401 da repetição apaga o pendente, sem aviso de sessão terminada', async () => {
    guardado.set('cm.encerramento', 'cma_de_A')
    const api = apiFalsa({ [ENCERRAR]: erroDaApi(401, 'NOT_AUTHENTICATED') })
    const { result } = await montar(api)
    await waitFor(() => expect(guardado.has('cm.encerramento')).toBe(false))
    expect(result.current.aviso).toBeNull()
  })

  it('sem rede, o pendente fica e é repetido quando a rede volta', async () => {
    const { api } = await dentroESair({ [ENCERRAR]: semConteudo }, true)
    expect(encerramentos(api)).toHaveLength(1)
    await act(async () => definirRede(false))
    api.ligarRede()
    await act(async () => definirRede(true))
    await waitFor(() => expect(encerramentos(api)).toHaveLength(2))
    expect(encerramentos(api)[1]?.autorizacao).toBe('Bearer cma_de_A')
    await waitFor(() => expect(guardado.has('cm.encerramento')).toBe(false))
  })

  it('a falha de rede na repetição mantém o pendente', async () => {
    guardado.set('cm.encerramento', 'cma_de_A')
    const api = apiFalsa({ [ENCERRAR]: semConteudo })
    api.desligarRede()
    await montar(api)
    await waitFor(() => expect(encerramentos(api)).toHaveLength(1))
    expect(guardado.get('cm.encerramento')).toBe('cma_de_A')
  })

  it('o login seguinte na instalação apaga o pendente', async () => {
    const { api, result } = await dentroESair(
      { [ENCERRAR]: semConteudo, 'POST /api/v1/acesso/app/sessao/': respostaDeLogin(USUARIO_B, 'cma_de_B') },
      true,
    )
    api.ligarRede()
    await act(async () => result.current.entrarComSenha('bruno', 'x'))
    expect(result.current.estado).toBe('DENTRO')
    expect(guardado.has('cm.encerramento')).toBe(false)
  })

  it('o 401 de uma repetição em voo não encerra a sessão de quem entrou depois', async () => {
    guardado.set('cm.encerramento', 'cma_de_A')
    let responder: (resposta: Response) => void = () => undefined
    const api = apiFalsa({
      [ENCERRAR]: () => new Promise<Response>((resolver) => (responder = resolver)),
      'POST /api/v1/acesso/app/sessao/': respostaDeLogin(USUARIO_B, 'cma_de_B'),
    })
    const { result } = await montar(api)
    await waitFor(() => expect(encerramentos(api)).toHaveLength(1))
    await act(async () => result.current.entrarComSenha('bruno', 'x'))
    await act(async () => responder(erroDaApi(401, 'NOT_AUTHENTICATED')()))
    expect(result.current.estado).toBe('DENTRO')
    expect(result.current.aviso).toBeNull()
    expect(guardado.get('cm.token')).toBe('cma_de_B')
  })

  it('o token pendente só vai no pedido de encerramento', async () => {
    const { api } = await dentroESair({ [ENCERRAR]: semConteudo, 'GET /api/v1/marca/': semConteudo }, true)
    api.ligarRede()
    await act(async () => definirRede(false))
    await act(async () => definirRede(true))
    await waitFor(() => expect(guardado.has('cm.encerramento')).toBe(false))
    const comOToken = api.pedidos.filter((pedido) => pedido.autorizacao === 'Bearer cma_de_A')
    const rotas = comOToken.map((pedido) => pedido.rota)
    expect(rotas.every((rota) => rota === ENCERRAR || rota.endsWith('/sessao/'))).toBe(true)
    expect(comOToken.filter((pedido) => pedido.rota.startsWith('GET')).length).toBe(1)
  })

  it('avisa quem acompanha a cada repetição com pendente, e só então', async () => {
    const aoRepetir = jest.fn()
    guardado.set('cm.token', 'cma_de_A')
    const api = apiFalsa({ 'GET /api/v1/acesso/app/sessao/': sessaoAtual(), [ENCERRAR]: semConteudo })
    const { result } = await montar(api)
    await waitFor(() => expect(result.current.estado).toBe('DENTRO'))
    act(() => {
      result.current.aoRepetirEncerramento(aoRepetir)
    })
    api.desligarRede()
    await act(async () => result.current.sair())
    expect(aoRepetir).not.toHaveBeenCalled()
    api.ligarRede()
    await act(async () => definirRede(false))
    await act(async () => definirRede(true))
    await waitFor(() => expect(aoRepetir).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(guardado.has('cm.encerramento')).toBe(false))
    await act(async () => definirRede(false))
    await act(async () => definirRede(true))
    expect(aoRepetir).toHaveBeenCalledTimes(1)
  })
})
