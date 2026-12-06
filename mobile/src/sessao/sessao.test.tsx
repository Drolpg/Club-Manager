import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { AppState, type AppStateStatus } from 'react-native'

import { resultado } from '@/api/cliente'
import { ProvedorDaApi, useApi } from '@/api/ProvedorDaApi'
import * as google from '@/sessao/google'
import {
  apiFalsa,
  erroDaApi,
  json,
  respostaDeLogin,
  semConteudo,
  sessaoAtual,
  USUARIO_A,
  USUARIO_B,
} from '@/test/apiFalsa'
import { guardado, leiturasQueFalham, limparArmazenamento } from '@/test/armazenamentoFalso'

import { ProvedorDeSessao, useSessao } from './ProvedorDeSessao'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('expo-device', () => ({ modelName: 'Pixel 8' }))
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-0000000000d4' }))
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

const googleFalso = google as jest.Mocked<typeof google>
const SESSAO_TERMINOU = 'Sua sessão terminou. Entre de novo.'

let aoMudarDePlano: ((estado: AppStateStatus) => void) | null = null

beforeEach(() => {
  limparArmazenamento()
  aoMudarDePlano = null
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_tipo, ouvinte) => {
    aoMudarDePlano = ouvinte as (estado: AppStateStatus) => void
    return { remove: jest.fn() }
  })
  googleFalso.desfazer.mockResolvedValue(undefined)
})

async function montar(api: ReturnType<typeof apiFalsa>) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  function Provedores({ children }: { children: ReactNode }) {
    return (
      <ProvedorDaApi endereco="http://localhost:8080" fetch={api.fetch}>
        <QueryClientProvider client={cliente}>
          <ProvedorDeSessao>{children}</ProvedorDeSessao>
        </QueryClientProvider>
      </ProvedorDaApi>
    )
  }
  const tela = await renderHook(() => ({ sessao: useSessao(), api: useApi() }), { wrapper: Provedores })
  return { ...tela, cliente }
}

function dadosEmCache(cliente: QueryClient): string {
  return JSON.stringify(cliente.getQueryCache().getAll().map((consulta) => consulta.state.data))
}

async function voltarAoPrimeiroPlano() {
  await act(async () => {
    aoMudarDePlano?.('background')
    aoMudarDePlano?.('active')
  })
}

describe('sessão no aparelho', () => {
  it('sem token guardado, abre fora da sessão e cria o ID de instalação', async () => {
    const { result } = await montar(apiFalsa())
    await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
    expect(guardado.get('cm.instalacao')).toBe('0190a0b0-0000-4000-8000-0000000000d4')
    expect(result.current.sessao.aviso).toBeNull()
  })

  it('com token válido, confere a sessão na API e entra sem pedir login', async () => {
    guardado.set('cm.token', 'cma_guardado')
    const api = apiFalsa({ 'GET /api/v1/acesso/app/sessao/': sessaoAtual() })
    const { result } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('DENTRO'))
    expect(result.current.sessao.usuario?.nome).toBe('Ana Diretora')
    expect(api.pedidos[0]).toMatchObject({
      rota: 'GET /api/v1/acesso/app/sessao/',
      autorizacao: 'Bearer cma_guardado',
    })
  })

  it('sem rede na abertura, mostra "sem conexão", guarda o token e entra ao tentar de novo', async () => {
    guardado.set('cm.token', 'cma_guardado')
    const api = apiFalsa({ 'GET /api/v1/acesso/app/sessao/': sessaoAtual() })
    api.desligarRede()
    const { result } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('SEM_CONEXAO'))
    expect(guardado.get('cm.token')).toBe('cma_guardado')
    api.ligarRede()
    await act(async () => result.current.sessao.tentarDeNovo())
    await waitFor(() => expect(result.current.sessao.estado).toBe('DENTRO'))
  })

  it('token recusado na abertura apaga o token e avisa que a sessão terminou', async () => {
    guardado.set('cm.token', 'cma_vencido')
    const api = apiFalsa({ 'GET /api/v1/acesso/app/sessao/': erroDaApi(401, 'NOT_AUTHENTICATED') })
    const { result } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
    expect(result.current.sessao.aviso).toBe(SESSAO_TERMINOU)
    expect(guardado.has('cm.token')).toBe(false)
  })

  it('leitura do token que falha vale como sem sessão', async () => {
    guardado.set('cm.token', 'cma_ilegivel')
    leiturasQueFalham.add('cm.token')
    const { result } = await montar(apiFalsa())
    await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
    expect(guardado.has('cm.token')).toBe(false)
  })

  it('entrar com senha manda o aparelho, guarda só o token e não deixa a senha em cache nenhum', async () => {
    const api = apiFalsa({ 'POST /api/v1/acesso/app/sessao/': respostaDeLogin() })
    const { result, cliente } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
    await act(async () => result.current.sessao.entrarComSenha('ana', 'senha-secreta'))
    expect(result.current.sessao.estado).toBe('DENTRO')
    expect(result.current.sessao.usuario?.nome_de_usuario).toBe('ana')
    expect(guardado.get('cm.token')).toBe('cma_token_novo')
    expect(api.pedidos[0]).toEqual({
      rota: 'POST /api/v1/acesso/app/sessao/',
      autorizacao: null,
      corpo: {
        identificador: 'ana',
        senha: 'senha-secreta',
        aparelho: {
          instalacao_id: '0190a0b0-0000-4000-8000-0000000000d4',
          plataforma: 'ANDROID',
          modelo: 'Pixel 8',
        },
      },
    })
    expect(cliente.getMutationCache().getAll()).toHaveLength(0)
    expect(dadosEmCache(cliente)).not.toMatch(/senha-secreta|cma_token_novo/)
  })

  it('login recusado não guarda token e devolve o erro da API', async () => {
    const api = apiFalsa({ 'POST /api/v1/acesso/app/sessao/': erroDaApi(401, 'CREDENCIAIS_INVALIDAS') })
    const { result } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
    const tentativa = act(async () => result.current.sessao.entrarComSenha('ana', 'errada'))
    await expect(tentativa).rejects.toMatchObject({ codigo: 'CREDENCIAIS_INVALIDAS' })
    expect(guardado.has('cm.token')).toBe(false)
    expect(result.current.sessao.estado).toBe('FORA')
  })

  it('entrar com o Google manda a credencial e o aparelho e desfaz a escolha de conta', async () => {
    googleFalso.entrar.mockResolvedValue({ tipo: 'credencial', credencial: 'credencial-do-google' })
    const api = apiFalsa({ 'POST /api/v1/acesso/app/sessao/google/': respostaDeLogin() })
    const { result, cliente } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
    await act(async () => {
      await result.current.sessao.entrarComGoogle()
    })
    expect(result.current.sessao.estado).toBe('DENTRO')
    expect(api.pedidos[0]?.corpo).toMatchObject({
      credencial: 'credencial-do-google',
      aparelho: { plataforma: 'ANDROID' },
    })
    expect(googleFalso.desfazer).toHaveBeenCalled()
    expect(cliente.getMutationCache().getAll()).toHaveLength(0)
  })

  it('cancelar a escolha de conta do Google não faz pedido', async () => {
    googleFalso.entrar.mockResolvedValue({ tipo: 'cancelado' })
    const api = apiFalsa()
    const { result } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
    let retorno: 'cancelado' | void = undefined
    await act(async () => {
      retorno = await result.current.sessao.entrarComGoogle()
    })
    expect(retorno).toBe('cancelado')
    expect(api.pedidos).toHaveLength(0)
  })

  it('Google indisponível no aparelho dá um erro próprio do app, sem pedido', async () => {
    googleFalso.entrar.mockResolvedValue({ tipo: 'indisponivel' })
    const api = apiFalsa()
    const { result } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
    await expect(act(async () => result.current.sessao.entrarComGoogle())).rejects.toMatchObject({
      codigo: 'GOOGLE_INDISPONIVEL_NO_APARELHO',
    })
    expect(api.pedidos).toHaveLength(0)
  })

  it('vários 401 ao mesmo tempo encerram a sessão uma vez só; um login novo volta a valer', async () => {
    guardado.set('cm.token', 'cma_guardado')
    const api = apiFalsa({ 'GET /api/v1/acesso/app/sessao/': sessaoAtual() })
    const { result } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('DENTRO'))
    api.rotas['GET /api/v1/acesso/app/sessao/'] = erroDaApi(401, 'NOT_AUTHENTICATED')
    const { logada } = result.current.api
    await act(async () => {
      await Promise.allSettled([1, 2, 3].map(() => resultado(logada.GET('/api/v1/acesso/app/sessao/'))))
    })
    expect(result.current.sessao.estado).toBe('FORA')
    expect(result.current.sessao.aviso).toBe(SESSAO_TERMINOU)
    api.rotas['POST /api/v1/acesso/app/sessao/'] = respostaDeLogin(USUARIO_B, 'cma_de_B')
    await act(async () => result.current.sessao.entrarComSenha('bruno', 'x'))
    expect(result.current.sessao.estado).toBe('DENTRO')
    expect(result.current.sessao.aviso).toBeNull()
    await act(async () => {
      await resultado(logada.GET('/api/v1/acesso/app/sessao/')).catch(() => undefined)
    })
    expect(result.current.sessao.estado).toBe('FORA')
  })

  it('ao voltar do segundo plano, confere a sessão: encerrada à distância leva à entrada', async () => {
    guardado.set('cm.token', 'cma_guardado')
    const api = apiFalsa({ 'GET /api/v1/acesso/app/sessao/': sessaoAtual() })
    const { result } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('DENTRO'))
    api.rotas['GET /api/v1/acesso/app/sessao/'] = erroDaApi(401, 'NOT_AUTHENTICATED')
    await voltarAoPrimeiroPlano()
    await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
    expect(result.current.sessao.aviso).toBe(SESSAO_TERMINOU)
  })

  it('ao voltar do segundo plano sem rede, continua dentro', async () => {
    guardado.set('cm.token', 'cma_guardado')
    const api = apiFalsa({ 'GET /api/v1/acesso/app/sessao/': sessaoAtual() })
    const { result } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('DENTRO'))
    api.desligarRede()
    await voltarAoPrimeiroPlano()
    await waitFor(() => expect(api.pedidos).toHaveLength(2))
    expect(result.current.sessao.estado).toBe('DENTRO')
    expect(guardado.get('cm.token')).toBe('cma_guardado')
  })

  it.each([
    ['sucesso', semConteudo],
    ['erro', erroDaApi(500, 'ERRO_INTERNO')],
    ['401', erroDaApi(401, 'NOT_AUTHENTICATED')],
  ])('sair com %s apaga o token e os dados do usuário e mantém marca, ID e tema', async (_caso, resposta) => {
    guardado.set('cm.token', 'cma_guardado')
    guardado.set('cm.tema', 'escuro')
    const api = apiFalsa({
      'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
      'DELETE /api/v1/acesso/app/sessao/': resposta,
    })
    const { result, cliente } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('DENTRO'))
    cliente.setQueryData(['marca'], { nome_do_clube: 'Clube' })
    cliente.setQueryData(['configuracao'], { google_client_id: null })
    await act(async () => result.current.sessao.sair())
    expect(result.current.sessao.estado).toBe('FORA')
    expect(result.current.sessao.aviso).toBeNull()
    expect(result.current.sessao.usuario).toBeNull()
    expect(guardado.has('cm.token')).toBe(false)
    expect(guardado.get('cm.instalacao')).toBeDefined()
    expect(guardado.get('cm.tema')).toBe('escuro')
    expect(cliente.getQueryData(['sessao'])).toBeUndefined()
    expect(cliente.getQueryData(['marca'])).toEqual({ nome_do_clube: 'Clube' })
    expect(cliente.getQueryData(['configuracao'])).toEqual({ google_client_id: null })
    expect(api.pedidos.at(-1)).toMatchObject({
      rota: 'DELETE /api/v1/acesso/app/sessao/',
      autorizacao: 'Bearer cma_guardado',
    })
  })

  it('sair sem rede também sai: apaga o token e volta à entrada', async () => {
    guardado.set('cm.token', 'cma_guardado')
    const api = apiFalsa({ 'GET /api/v1/acesso/app/sessao/': sessaoAtual() })
    const { result } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('DENTRO'))
    api.desligarRede()
    await act(async () => result.current.sessao.sair())
    expect(result.current.sessao.estado).toBe('FORA')
    expect(guardado.has('cm.token')).toBe(false)
  })

  it('A sai com uma leitura dela ainda em voo; B entra e não vê nada de A', async () => {
    guardado.set('cm.token', 'cma_de_A')
    let liberar: (resposta: Response) => void = () => undefined
    const api = apiFalsa({
      'GET /api/v1/acesso/app/sessao/': sessaoAtual(USUARIO_A),
      'DELETE /api/v1/acesso/app/sessao/': semConteudo,
      'GET /api/v1/notificacoes/': () => new Promise<Response>((resolver) => (liberar = resolver)),
      'POST /api/v1/acesso/app/sessao/': respostaDeLogin(USUARIO_B, 'cma_de_B'),
    })
    const { result, cliente } = await montar(api)
    await waitFor(() => expect(result.current.sessao.estado).toBe('DENTRO'))
    const { logada } = result.current.api
    const leituraDeA = cliente
      .fetchQuery({
        queryKey: ['dados-de-A'],
        queryFn: () => resultado(logada.GET('/api/v1/notificacoes/' as never)),
      })
      .catch(() => undefined)
    const pediuDadosDeA = () => api.pedidos.some((pedido) => pedido.rota === 'GET /api/v1/notificacoes/')
    await waitFor(() => expect(pediuDadosDeA()).toBe(true))
    await act(async () => result.current.sessao.sair())
    liberar(json(200, { segredo_de_A: 'dado de A' }))
    await act(async () => {
      await leituraDeA
    })
    await act(async () => result.current.sessao.entrarComSenha('bruno', 'x'))
    expect(result.current.sessao.usuario?.nome_de_usuario).toBe('bruno')
    expect(dadosEmCache(cliente)).not.toMatch(/dado de A|Ana Diretora/)
  })
})
