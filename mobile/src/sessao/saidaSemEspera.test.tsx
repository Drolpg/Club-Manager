import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { resultado } from '@/api/cliente'
import { ProvedorDaApi, useApi } from '@/api/ProvedorDaApi'
import * as fotosDosSeletores from '@/arquivos/fotosDosSeletores'
import {
  apiFalsa,
  erroDaApi,
  respostaDeLogin,
  semConteudo,
  sessaoAtual,
  USUARIO_B,
  type Responder,
} from '@/test/apiFalsa'
import { armazenamentoSeguroFalso, guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { definirRede } from '@/test/redeFalsa'

import { ProvedorDeSessao, useSessao } from './ProvedorDeSessao'

jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('expo-device', () => ({ modelName: 'Pixel 8' }))
jest.mock('expo-crypto', () => ({ randomUUID: () => '0190a0b0-0000-4000-8000-0000000000d4' }))
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)

const ENCERRAR = 'DELETE /api/v1/acesso/app/sessao/'
const ENTRAR = 'POST /api/v1/acesso/app/sessao/'
const DE_A = 'cma_de_A'
const DE_B = 'cma_de_B'

beforeEach(() => {
  limparArmazenamento()
})

afterEach(() => {
  jest.restoreAllMocks()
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
  const tela = await renderHook(() => ({ sessao: useSessao(), api: useApi() }), { wrapper: Provedores })
  return { ...tela, cliente }
}

/** Uma rota que só responde quando o teste manda, um pedido de cada vez. */
function preso() {
  const soltar: ((resposta: Response) => void)[] = []
  const responder: Responder = () => new Promise<Response>((resolver) => soltar.push(resolver))
  return { responder, soltar }
}

function encerramentos(api: ReturnType<typeof apiFalsa>) {
  return api.pedidos.filter((pedido) => pedido.rota === ENCERRAR)
}

async function dentro(rotas: Record<string, Responder>) {
  guardado.set('cm.token', DE_A)
  const api = apiFalsa({ 'GET /api/v1/acesso/app/sessao/': sessaoAtual(), ...rotas })
  const tela = await montar(api)
  await waitFor(() => expect(tela.result.current.sessao.estado).toBe('DENTRO'))
  return { api, ...tela }
}

type Tela = Awaited<ReturnType<typeof montar>>

// Sem esperar a promessa de "sair": o teste confere o que a pessoa vê, e não quando a rede responde.
async function tocarEmSair(result: Tela['result']) {
  await act(async () => {
    void result.current.sessao.sair().catch(() => undefined)
  })
  await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
}

async function entrarComoB(result: Tela['result']) {
  await act(async () => result.current.sessao.entrarComSenha('bruno', 'x'))
  await waitFor(() => expect(result.current.sessao.estado).toBe('DENTRO'))
}

describe('a saída não espera a rede', () => {
  it('sem resposta da API, mostra a entrada com o aparelho limpo e o encerramento guardado', async () => {
    const rede = preso()
    const { api, result, cliente } = await dentro({ [ENCERRAR]: rede.responder })
    cliente.setQueryData(['dados-da-conta'], 'de quem saiu')

    await tocarEmSair(result)

    expect(guardado.has('cm.token')).toBe(false)
    expect(guardado.get('cm.encerramento')).toBe(DE_A)
    expect(cliente.getQueryData(['dados-da-conta'])).toBeUndefined()
    await waitFor(() => expect(encerramentos(api)).toHaveLength(1))
    expect(encerramentos(api)[0]?.autorizacao).toBe(`Bearer ${DE_A}`)
  })

  it.each([
    ['sucesso', semConteudo],
    ['recusa', erroDaApi(401, 'NOT_AUTHENTICATED')],
  ])('a resposta com %s que chega depois da entrada seguinte não mexe nela', async (_caso, resposta) => {
    const rede = preso()
    const { result } = await dentro({
      [ENCERRAR]: rede.responder,
      [ENTRAR]: respostaDeLogin(USUARIO_B, DE_B),
    })
    await tocarEmSair(result)
    await entrarComoB(result)

    await act(async () => rede.soltar[0]?.(resposta()))

    expect(result.current.sessao.estado).toBe('DENTRO')
    expect(result.current.sessao.aviso).toBeNull()
    expect(guardado.get('cm.token')).toBe(DE_B)
    expect(guardado.has('cm.encerramento')).toBe(false)
  })

  it('a resposta atrasada de uma saída não apaga o encerramento guardado da saída seguinte', async () => {
    const rede = preso()
    const { api, result } = await dentro({
      [ENCERRAR]: rede.responder,
      [ENTRAR]: respostaDeLogin(USUARIO_B, DE_B),
    })
    await tocarEmSair(result)
    await entrarComoB(result)
    api.desligarRede()
    await tocarEmSair(result)
    await waitFor(() => expect(guardado.get('cm.encerramento')).toBe(DE_B))

    await act(async () => rede.soltar[0]?.(semConteudo()))

    expect(guardado.get('cm.encerramento')).toBe(DE_B)
  })

  it.each([
    ['erro da API', false],
    ['falta de rede', true],
  ])('com %s, o encerramento fica guardado e é repetido quando a rede volta', async (_caso, semRede) => {
    const { api, result } = await dentro({ [ENCERRAR]: erroDaApi(500, 'ERRO_INTERNO') })
    if (semRede) api.desligarRede()
    await tocarEmSair(result)
    await waitFor(() => expect(encerramentos(api)).toHaveLength(1))
    expect(guardado.get('cm.encerramento')).toBe(DE_A)

    api.ligarRede()
    await act(async () => definirRede(false))
    await act(async () => definirRede(true))

    await waitFor(() => expect(encerramentos(api)).toHaveLength(2))
    expect(encerramentos(api)[1]?.autorizacao).toBe(`Bearer ${DE_A}`)
  })

  it('a falha ao guardar o encerramento não segura a saída, e o pedido ainda vai', async () => {
    const gravar = armazenamentoSeguroFalso.setItemAsync
    const original = gravar.getMockImplementation()!
    gravar.mockImplementation(async (chave: string, valor: string) => {
      if (chave === 'cm.encerramento') throw new Error('armazenamento indisponível')
      return original(chave, valor)
    })
    try {
      const { api, result } = await dentro({ [ENCERRAR]: erroDaApi(500, 'ERRO_INTERNO') })

      await tocarEmSair(result)

      expect(guardado.has('cm.token')).toBe(false)
      await waitFor(() => expect(encerramentos(api)).toHaveLength(1))
      expect(encerramentos(api)[0]?.autorizacao).toBe(`Bearer ${DE_A}`)
    } finally {
      gravar.mockImplementation(original)
    }
  })

  it('na abertura, uma saída já decidida abre fora, encerra e apaga o que a conta deixou', async () => {
    const fotos = jest.spyOn(fotosDosSeletores, 'apagarFotosDosSeletores')
    guardado.set('cm.token', DE_A)
    guardado.set('cm.encerramento', DE_A)
    // A resposta vem na hora, como numa rede boa. Se o token ainda estivesse no aparelho quando o pedido sai,
    // um app fechado em seguida abriria com uma sessão que a API já encerrou.
    let tokenNoAparelho: boolean | null = null
    const api = apiFalsa({
      'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
      [ENCERRAR]: () => {
        tokenNoAparelho = guardado.has('cm.token')
        return semConteudo()
      },
    })

    const { result } = await montar(api)

    await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
    await waitFor(() => expect(guardado.has('cm.encerramento')).toBe(false))
    expect(guardado.has('cm.token')).toBe(false)
    expect(result.current.sessao.aviso).toBeNull()
    expect(fotos).toHaveBeenCalled()
    expect(encerramentos(api)).toHaveLength(1)
    expect(tokenNoAparelho).toBe(false)
    expect(api.pedidos.filter((pedido) => pedido.rota.startsWith('GET /api/v1/acesso/app/'))).toEqual([])
  })

  it('a recusa de uma leitura que chega depois da saída não avisa que a sessão terminou', async () => {
    const leitura = preso()
    const rede = preso()
    const { result } = await dentro({
      [ENCERRAR]: rede.responder,
      'GET /api/v1/notificacoes/': leitura.responder,
    })
    const emVoo = resultado(result.current.api.logada.GET('/api/v1/notificacoes/' as never)).catch(
      () => undefined,
    )
    await waitFor(() => expect(leitura.soltar).toHaveLength(1))
    await tocarEmSair(result)

    await act(async () => leitura.soltar[0]?.(erroDaApi(401, 'NOT_AUTHENTICATED')()))
    await emVoo

    expect(result.current.sessao.estado).toBe('FORA')
    expect(result.current.sessao.aviso).toBeNull()
  })

  it('dois toques em "Sair" fazem um pedido só', async () => {
    const rede = preso()
    const { api, result } = await dentro({ [ENCERRAR]: rede.responder })

    await act(async () => {
      void result.current.sessao.sair()
      void result.current.sessao.sair()
    })

    await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
    expect(encerramentos(api)).toHaveLength(1)
  })

  it('a rede que volta no meio de um login não repete o encerramento que o login está apagando', async () => {
    const { api, result } = await dentro({
      [ENCERRAR]: semConteudo,
      [ENTRAR]: respostaDeLogin(USUARIO_B, DE_B),
    })
    api.desligarRede()
    await tocarEmSair(result)
    await waitFor(() => expect(guardado.get('cm.encerramento')).toBe(DE_A))
    api.ligarRede()
    const ouvinte = jest.fn()
    result.current.sessao.aoRepetirEncerramento(ouvinte)
    // O apagamento do pendente, feito pelo login, só termina quando o teste mandar.
    const apagar = armazenamentoSeguroFalso.deleteItemAsync
    const original = apagar.getMockImplementation()!
    let soltar: (() => void) | null = null
    apagar.mockImplementation(async (chave: string) => {
      if (chave === 'cm.encerramento') await new Promise<void>((resolver) => (soltar = resolver))
      return original(chave)
    })
    try {
      await act(async () => {
        void result.current.sessao.entrarComSenha('bruno', 'x')
      })
      await waitFor(() => expect(soltar).not.toBeNull())
      await act(async () => definirRede(false))
      await act(async () => definirRede(true))

      await act(async () => soltar?.())
      await waitFor(() => expect(result.current.sessao.estado).toBe('DENTRO'))

      expect(ouvinte).not.toHaveBeenCalled()
      expect(encerramentos(api)).toHaveLength(1)
    } finally {
      apagar.mockImplementation(original)
    }
  })

  it('o 401 com a limpeza falhando leva à entrada, com o aviso e sem token na memória', async () => {
    const { api, result, cliente } = await dentro({
      'GET /api/v1/notificacoes/': erroDaApi(401, 'NOT_AUTHENTICATED'),
      'GET /api/v1/marca/': semConteudo,
    })
    jest.spyOn(cliente, 'cancelQueries').mockRejectedValueOnce(new Error('falha do teste'))

    const leitura = resultado(result.current.api.logada.GET('/api/v1/notificacoes/' as never))
    await act(async () => {
      await leitura.catch(() => undefined)
    })

    await waitFor(() => expect(result.current.sessao.estado).toBe('FORA'))
    expect(result.current.sessao.aviso).toBe('Sua sessão terminou. Entre de novo.')
    expect(guardado.has('cm.token')).toBe(false)
    await act(async () => {
      await result.current.api.logada.GET('/api/v1/marca/')
    })
    expect(api.pedidos.at(-1)?.autorizacao).toBeNull()
  })

  it.each(['o cancelamento das leituras', 'o apagamento das fotos'])(
    'se falha %s, a saída termina mesmo assim e sem token na memória',
    async (etapa) => {
      const { api, result, cliente } = await dentro({
        [ENCERRAR]: semConteudo,
        'GET /api/v1/marca/': semConteudo,
      })
      if (etapa === 'o cancelamento das leituras') {
        jest.spyOn(cliente, 'cancelQueries').mockRejectedValueOnce(new Error('falha do teste'))
      } else {
        jest.spyOn(fotosDosSeletores, 'apagarFotosDosSeletores').mockImplementationOnce(() => {
          throw new Error('falha do teste')
        })
      }

      await tocarEmSair(result)

      expect(guardado.has('cm.token')).toBe(false)
      await act(async () => {
        await result.current.api.logada.GET('/api/v1/marca/')
      })
      expect(api.pedidos.at(-1)?.autorizacao).toBeNull()
    },
  )
})
