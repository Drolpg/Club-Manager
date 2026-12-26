// No Android, a tarefa recriada depois de o sistema encerrar o app volta com a intenção que a criou: o push
// ou o link antigos. O link que a reabriu chega antes de o React Native estar pronto e só fica guardado no
// expo-linking. Vale o gesto mais novo da pessoa (RF-160).
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'

import { erroDaApi, json, respostaDeLogin, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { definirLinks, ultimoLink } from '@/test/linksFalsos'
import {
  definirNotificacoes,
  limparNotificacoes,
  sistemaFalso,
  tocarNoAviso,
} from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ID_DO_LINK = '0190e000-0000-7000-8000-000000000081'
const ID_DO_PUSH = '0190e000-0000-7000-8000-000000000082'
const ID_DO_LINK_ANTIGO = '0190e000-0000-7000-8000-000000000083'
const LINK = `clubmanager://cobranca/${ID_DO_LINK}`
const LINK_ANTIGO = `clubmanager://cobranca/${ID_DO_LINK_ANTIGO}`
const AVISO = notificacao({ titulo: 'Nova cobrança', item_tipo: 'cobranca', item_id: ID_DO_PUSH })
const LER = `POST /api/v1/notificacoes/${AVISO.id}/ler/`
const SESSAO = 'GET /api/v1/acesso/app/sessao/'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  definirLinks({ daIntencao: null, ultimo: null })
  jest.restoreAllMocks()
})

function rotasDaCobranca(id: string, descricao: string): Record<string, Responder> {
  return {
    [`GET /api/v1/financeiro/cobrancas/${id}/`]: () => json(200, detalheDaCobranca({ id, descricao })),
    [`GET /api/v1/financeiro/cobrancas/${id}/historico/`]: () => json(200, []),
  }
}

/** `inicial` é o que o roteador lê da intenção que criou a tarefa; sem link nela, a raiz. */
async function abrir(inicial = '/', extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...caixaFalsa([AVISO]).rotas,
      ...rotasDaCobranca(ID_DO_LINK, 'Cobrança do link'),
      ...rotasDaCobranca(ID_DO_LINK_ANTIGO, 'Cobrança do link antigo'),
      ...rotasDaCobranca(ID_DO_PUSH, 'Cobrança do push'),
      'POST /api/v1/acesso/app/sessao/': respostaDeLogin(),
      ...extras,
    }),
  )
  jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => falsa.fetch(entrada as Request))
  await renderRouter('./src/app', { initialUrl: inicial })
  return falsa
}

type Falsa = Awaited<ReturnType<typeof abrir>>

const leituras = (falsa: Falsa) => falsa.pedidos.filter((pedido) => pedido.rota === LER).length
const pediuCobranca = (falsa: Falsa, id: string) =>
  falsa.pedidos.some((pedido) => pedido.rota === `GET /api/v1/financeiro/cobrancas/${id}/`)

async function escoar() {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(500)
  })
}

describe('link tocado com o app encerrado pelo sistema', () => {
  it('na tarefa nascida de um push, abre o item do link, e o push antigo não volta', async () => {
    definirNotificacoes({ ultimoToque: AVISO.id })
    definirLinks({ daIntencao: null, ultimo: LINK })
    const falsa = await abrir()

    expect(await screen.findByRole('header', { name: 'Cobrança do link' })).toBeOnTheScreen()
    await escoar()
    expect(screen).toHavePathname(`/cobranca/${ID_DO_LINK}`)
    expect(leituras(falsa)).toBe(0)
    expect(pediuCobranca(falsa, ID_DO_PUSH)).toBe(false)
    expect(sistemaFalso.esquecerUltimoToque).toHaveBeenCalled()
  })

  it('na tarefa nascida de outro link, abre o novo, e o antigo não é nem pedido', async () => {
    definirLinks({ daIntencao: LINK_ANTIGO, ultimo: LINK })
    const falsa = await abrir(LINK_ANTIGO)

    expect(await screen.findByRole('header', { name: 'Cobrança do link' })).toBeOnTheScreen()
    expect(screen).toHavePathname(`/cobranca/${ID_DO_LINK}`)
    expect(pediuCobranca(falsa, ID_DO_LINK_ANTIGO)).toBe(false)
  })

  it('depois do link, um toque novo no push abre o item do push', async () => {
    definirNotificacoes({ ultimoToque: AVISO.id })
    definirLinks({ daIntencao: null, ultimo: LINK })
    const falsa = await abrir()
    await screen.findByRole('header', { name: 'Cobrança do link' })

    await act(async () => tocarNoAviso(AVISO.id))

    await waitFor(() => expect(screen).toHavePathname(`/cobranca/${ID_DO_PUSH}`))
    expect(leituras(falsa)).toBe(1)
  })

  it('o link já aberto não volta quando o app é reaberto pelo ícone no mesmo processo', async () => {
    definirLinks({ daIntencao: null, ultimo: LINK })
    await abrir()
    await screen.findByRole('header', { name: 'Cobrança do link' })
    expect(ultimoLink()).toBeNull()
    await screen.unmount()

    await abrir()

    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    expect(screen).toHavePathname('/')
  })
})

describe('push tocado com o app encerrado, na tarefa nascida de um link', () => {
  it.each([
    ['com o link lido da intenção', LINK],
    ['com a leitura do link estourando o prazo do roteador', '/'],
  ])('%s, abre o item do push', async (_caso, inicial) => {
    definirNotificacoes({ ultimoToque: AVISO.id })
    definirLinks({ daIntencao: LINK, ultimo: LINK })
    const falsa = await abrir(inicial)

    await waitFor(() => expect(screen).toHavePathname(`/cobranca/${ID_DO_PUSH}`))
    expect(leituras(falsa)).toBe(1)
  })
})

describe('link mais novo que o push com a sessão encerrada', () => {
  it.each([
    ['sem token guardado', () => guardado.delete('cm.token'), {}],
    ['com o token recusado', () => undefined, { [SESSAO]: erroDaApi(401, 'NOT_AUTHENTICATED') }],
  ])('%s, vai à entrada, e o login seguinte não abre o aviso', async (_caso, preparar, extras) => {
    preparar()
    definirNotificacoes({ ultimoToque: AVISO.id })
    definirLinks({ daIntencao: null, ultimo: LINK })
    const falsa = await abrir('/', extras)
    await waitFor(() => expect(screen).toHavePathname('/entrar'))
    expect(pediuCobranca(falsa, ID_DO_LINK)).toBe(false)

    await fireEvent.changeText(await screen.findByLabelText('Nome de usuário ou e-mail'), 'ana')
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-secreta')
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(screen).not.toHavePathname('/entrar'))
    await escoar()

    expect(leituras(falsa)).toBe(0)
    expect(pediuCobranca(falsa, ID_DO_PUSH)).toBe(false)
  })
})
