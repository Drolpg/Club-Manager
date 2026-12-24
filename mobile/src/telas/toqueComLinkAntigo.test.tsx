// O app aberto por um link começa no detalhe do item, sem a área das abas montada. No Android, a tarefa
// recriada volta com o link que a abriu, e o toque no push chega junto: ele é a vontade mais nova (RF-160).
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'

import { erroDaApi, json, respostaDeLogin, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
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

const ID_DO_LINK = '0190e000-0000-7000-8000-000000000071'
const ID_DO_PUSH = '0190e000-0000-7000-8000-000000000072'
const LINK = `/cobranca/${ID_DO_LINK}`
const AVISO = notificacao({ titulo: 'Nova cobrança', item_tipo: 'cobranca', item_id: ID_DO_PUSH })
const LER = `POST /api/v1/notificacoes/${AVISO.id}/ler/`
const SESSAO = 'GET /api/v1/acesso/app/sessao/'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function rotasDaCobranca(id: string, descricao: string): Record<string, Responder> {
  return {
    [`GET /api/v1/financeiro/cobrancas/${id}/`]: () => json(200, detalheDaCobranca({ id, descricao })),
    [`GET /api/v1/financeiro/cobrancas/${id}/historico/`]: () => json(200, []),
  }
}

async function abrirPeloLink(extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...caixaFalsa([AVISO]).rotas,
      ...rotasDaCobranca(ID_DO_LINK, 'Cobrança do link'),
      ...rotasDaCobranca(ID_DO_PUSH, 'Cobrança do push'),
      'POST /api/v1/acesso/app/sessao/': respostaDeLogin(),
      ...extras,
    }),
  )
  jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => falsa.fetch(entrada as Request))
  await renderRouter('./src/app', { initialUrl: LINK })
  return falsa
}

const leituras = (falsa: Awaited<ReturnType<typeof abrirPeloLink>>) =>
  falsa.pedidos.filter((pedido) => pedido.rota === LER).length

const noItemDoPush = () => waitFor(() => expect(screen).toHavePathname(`/cobranca/${ID_DO_PUSH}`))

async function entrarPorSenha() {
  await fireEvent.changeText(await screen.findByLabelText('Nome de usuário ou e-mail'), 'ana')
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-secreta')
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
  await waitFor(() => expect(screen).not.toHavePathname('/entrar'))
}

describe('toque no push com o app aberto por um link', () => {
  it('encerrado pelo sistema e reaberto pelo toque, abre o item do push, lido uma vez só', async () => {
    definirNotificacoes({ ultimoToque: AVISO.id })
    const falsa = await abrirPeloLink()

    await noItemDoPush()
    expect(await screen.findByRole('header', { name: 'Cobrança do push' })).toBeOnTheScreen()
    expect(leituras(falsa)).toBe(1)
    expect(sistemaFalso.esquecerUltimoToque).toHaveBeenCalled()

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
    expect(leituras(falsa)).toBe(1)
  })

  it('ainda na tela do link, o toque abre o item do push na hora', async () => {
    const falsa = await abrirPeloLink()
    await screen.findByRole('header', { name: 'Cobrança do link' })

    await act(async () => tocarNoAviso(AVISO.id))

    await noItemDoPush()
    expect(leituras(falsa)).toBe(1)
  })

  it('sem toque, o link abre o item dele e nenhum aviso é lido', async () => {
    const falsa = await abrirPeloLink()

    expect(await screen.findByRole('header', { name: 'Cobrança do link' })).toBeOnTheScreen()
    expect(screen).toHavePathname(LINK)
    expect(leituras(falsa)).toBe(0)
  })
})

describe('toque no push com link e a sessão encerrada', () => {
  it.each([
    ['sem token guardado', () => guardado.delete('cm.token'), {}],
    ['com o token recusado', () => undefined, { [SESSAO]: erroDaApi(401, 'NOT_AUTHENTICATED') }],
  ])('%s, vai à entrada, e o login seguinte não abre o aviso', async (_caso, preparar, extras) => {
    preparar()
    definirNotificacoes({ ultimoToque: AVISO.id })
    const falsa = await abrirPeloLink(extras)
    await waitFor(() => expect(screen).toHavePathname('/entrar'))
    expect(leituras(falsa)).toBe(0)

    await entrarPorSenha()

    await waitFor(() =>
      expect(falsa.pedidos.some((pedido) => pedido.rota.endsWith('/notificacoes/resumo/'))).toBe(true),
    )
    expect(leituras(falsa)).toBe(0)
    expect(screen).not.toHavePathname(`/cobranca/${ID_DO_PUSH}`)
  })
})
