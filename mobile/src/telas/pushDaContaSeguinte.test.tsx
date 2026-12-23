import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert, AppState, type AppStateStatus } from 'react-native'

import {
  apiFalsa,
  json,
  respostaDeLogin,
  semConteudo,
  sessaoAtual,
  USUARIO_B,
  type Responder,
} from '@/test/apiFalsa'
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
const REGISTRO = 'POST /api/v1/notificacoes/aparelhos/'
const DE_B = 'Bearer cma_de_B'
const DE_C = 'Bearer cma_de_C'
const USUARIO_C = {
  ...USUARIO_B,
  id: '0190a0b0-0000-7000-8000-0000000000c9',
  nome: 'Carla',
  nome_de_usuario: 'carla',
  email: 'carla@example.org',
}
// A fila do push não espera um esquecimento além disto.
const LIMITE_DA_FILA_MS = 10_000

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirNotificacoes({ permissao: 'concedida' })
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => void botoes?.[1]?.onPress?.())
})

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

async function abrirComA(registro: Responder = semConteudo) {
  guardado.set('cm.token', 'cma_de_A')
  const falsa = apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual(),
    // Quem entra é quem o formulário disser: B ou C.
    'POST /api/v1/acesso/app/sessao/': async (pedido) => {
      const { identificador } = (await pedido.clone().json()) as { identificador: string }
      return identificador === 'carla'
        ? respostaDeLogin(USUARIO_C, 'cma_de_C')()
        : respostaDeLogin(USUARIO_B, 'cma_de_B')()
    },
    [ENCERRAR]: semConteudo,
    [REGISTRO]: registro,
    ...caixaFalsa([]).rotas,
  })
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  return falsa
}

async function sair() {
  await fireEvent.press(screen.getByRole('tab', { name: 'Mais' }))
  await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }))
  await screen.findByLabelText('Nome de usuário ou e-mail')
}

async function entrarComo(identificador: string, nome: string) {
  await fireEvent.changeText(screen.getByLabelText('Nome de usuário ou e-mail'), identificador)
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-secreta')
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
  await screen.findByText(`Olá, ${nome}.`)
}

const entrarComoB = () => entrarComo('bruno', 'Bruno')

type Falsa = Awaited<ReturnType<typeof abrirComA>>

const registros = (falsa: Falsa) => falsa.pedidos.filter((pedido) => pedido.rota === REGISTRO)
const registrosDeB = (falsa: Falsa) => registros(falsa).filter((pedido) => pedido.autorizacao === DE_B)
const tokensDePush = (falsa: Falsa) =>
  registrosDeB(falsa).map((pedido) => (pedido.corpo as { token_de_push: string }).token_de_push)

/** O próximo esquecimento do token de push só termina quando o teste mandar. */
function prenderEsquecimento() {
  const preso = { soltar: () => undefined as void }
  sistemaFalso.esquecerToken.mockImplementationOnce(
    () => new Promise<undefined>((resolver) => (preso.soltar = () => resolver(undefined))),
  )
  return preso
}

async function escoar(ms = 20) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms)
  })
}

describe('push da conta seguinte', () => {
  it('o registro de quem entra só sai depois do esquecimento de quem saiu, com o token novo', async () => {
    jest.useFakeTimers()
    const falsa = await abrirComA()
    await waitFor(() => expect(registros(falsa)).toHaveLength(1))
    const esquecimento = prenderEsquecimento()
    await sair()
    await entrarComoB()
    await escoar()
    expect(registrosDeB(falsa)).toEqual([])

    definirNotificacoes({ permissao: 'concedida', token: 'push-novo' })
    await act(async () => esquecimento.soltar())

    await waitFor(() => expect(tokensDePush(falsa)).toEqual(['push-novo']))
  })

  it('o token obtido por quem saiu não é registrado na sessão de quem entrou', async () => {
    let entregar: (token: string) => void = () => undefined
    sistemaFalso.obterToken.mockImplementationOnce(
      () => new Promise<string>((resolver) => (entregar = resolver)),
    )
    const falsa = await abrirComA()
    await waitFor(() => expect(sistemaFalso.obterToken).toHaveBeenCalled())
    await sair()
    await entrarComoB()

    await act(async () => entregar('push-de-quem-saiu'))

    await waitFor(() => expect(registrosDeB(falsa)).not.toEqual([]))
    expect(tokensDePush(falsa)).not.toContain('push-de-quem-saiu')
  })

  it('sem resposta, registra após o limite, e o esquecimento atrasado registra uma vez só', async () => {
    jest.useFakeTimers()
    const falsa = await abrirComA()
    await waitFor(() => expect(registros(falsa)).toHaveLength(1))
    const esquecimento = prenderEsquecimento()
    await sair()
    await entrarComoB()
    await escoar()
    expect(registrosDeB(falsa)).toEqual([])
    await escoar(LIMITE_DA_FILA_MS)
    await waitFor(() => expect(registrosDeB(falsa)).toHaveLength(1))

    definirNotificacoes({ permissao: 'concedida', token: 'push-depois' })
    await act(async () => esquecimento.soltar())
    await waitFor(() => expect(registrosDeB(falsa)).toHaveLength(2))
    await escoar(LIMITE_DA_FILA_MS)

    expect(tokensDePush(falsa).at(-1)).toBe('push-depois')
    expect(registrosDeB(falsa)).toHaveLength(2)
  })

  it('o esquecimento atrasado registra uma vez quem está dentro quando ele termina', async () => {
    jest.useFakeTimers()
    const falsa = await abrirComA()
    await waitFor(() => expect(registros(falsa)).toHaveLength(1))
    const esquecimento = prenderEsquecimento()
    await sair()
    await entrarComoB()
    await escoar(LIMITE_DA_FILA_MS)
    await waitFor(() => expect(registrosDeB(falsa)).toHaveLength(1))
    await sair()
    await entrarComo('carla', 'Carla')
    await escoar(LIMITE_DA_FILA_MS)
    const registrosDeC = () => registros(falsa).filter((pedido) => pedido.autorizacao === DE_C)
    await waitFor(() => expect(registrosDeC()).toHaveLength(1))

    await act(async () => esquecimento.soltar())
    await waitFor(() => expect(registrosDeC()).toHaveLength(2))
    await escoar(LIMITE_DA_FILA_MS)

    expect(registrosDeC()).toHaveLength(2)
    expect(registrosDeB(falsa)).toHaveLength(1)
  })

  it.each(['o registro na API', 'a obtenção do token'])(
    'com %s de quem saiu sem resposta, o esquecimento sai na hora e quem entra registra',
    async (etapa) => {
      let registro: Responder = semConteudo
      if (etapa === 'o registro na API') {
        const semResposta = new Promise<Response>(() => undefined)
        registro = (pedido) => (pedido.headers.get('Authorization') === DE_B ? semConteudo() : semResposta)
      } else {
        sistemaFalso.obterToken.mockImplementationOnce(() => new Promise<string>(() => undefined))
      }
      const falsa = await abrirComA(registro)
      await waitFor(() => expect(sistemaFalso.obterToken).toHaveBeenCalled())

      await sair()
      await waitFor(() => expect(sistemaFalso.esquecerToken).toHaveBeenCalled())
      await entrarComoB()

      await waitFor(() => expect(registrosDeB(falsa)).toHaveLength(1))
    },
  )

  it('o registro atrasado de quem saiu não troca o que é de quem entrou', async () => {
    const aoMudarDePlano: ((estado: AppStateStatus) => void)[] = []
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_tipo, ouvinte) => {
      aoMudarDePlano.push(ouvinte as (estado: AppStateStatus) => void)
      return { remove: jest.fn() } as never
    })
    definirNotificacoes({ permissao: 'concedida', token: 'push-de-quem-saiu' })
    let responder: (resposta: Response) => void = () => undefined
    const falsa = await abrirComA((pedido) =>
      pedido.headers.get('Authorization') === DE_B
        ? semConteudo()
        : new Promise<Response>((resolver) => (responder = resolver)),
    )
    await waitFor(() => expect(registros(falsa)).toHaveLength(1))
    await sair()
    definirNotificacoes({ permissao: 'concedida', token: 'push-de-quem-entrou' })
    await entrarComoB()
    await waitFor(() => expect(tokensDePush(falsa)).toEqual(['push-de-quem-entrou']))

    await act(async () => responder(semConteudo()))
    await act(async () => {
      for (const ouvinte of aoMudarDePlano) ouvinte('active')
    })

    expect(tokensDePush(falsa)).toEqual(['push-de-quem-entrou'])
  })

  it('a resposta tardia sem ninguém dentro não registra nada', async () => {
    jest.useFakeTimers()
    const falsa = await abrirComA()
    await waitFor(() => expect(registros(falsa)).toHaveLength(1))
    const esquecimento = prenderEsquecimento()
    await sair()
    await entrarComoB()
    await escoar(LIMITE_DA_FILA_MS)
    await waitFor(() => expect(registrosDeB(falsa)).toHaveLength(1))
    await sair()
    const antes = registros(falsa).length

    await act(async () => esquecimento.soltar())
    await escoar(LIMITE_DA_FILA_MS)

    expect(registros(falsa)).toHaveLength(antes)
  })
})
