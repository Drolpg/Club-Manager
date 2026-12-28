// O roteador ouve os links antes de haver onde abri-los: enquanto a primeira tela não monta, ele os descarta.
// O link tocado nesse intervalo espera e abre quando a sessão é conferida (RF-160, D-71).
import { act, screen, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'

import { redirectSystemPath } from '@/app/+native-intent'
import { json, sessaoAtual, type Responder } from '@/test/apiFalsa'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { definirLinks, ouvirLinks, receberLink } from '@/test/linksFalsos'
import { definirNotificacoes, limparNotificacoes, tocarNoAviso } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ID_DO_LINK = '0190e000-0000-7000-8000-000000000091'
const ID_DO_PUSH = '0190e000-0000-7000-8000-000000000092'
const LINK = `clubmanager://cobranca/${ID_DO_LINK}`
const AVISO = notificacao({ titulo: 'Nova cobrança', item_tipo: 'cobranca', item_id: ID_DO_PUSH })

beforeAll(ouvirLinks)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  definirLinks({ daIntencao: null, ultimo: null })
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

/** Abre o app com a conferência da sessão parada até `confirmar`. */
async function abrirConferindo() {
  let confirmar = () => undefined as void
  const espera = new Promise<void>((resolver) => {
    confirmar = resolver
  })
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...caixaFalsa([AVISO]).rotas,
      ...rotasDaCobranca(ID_DO_LINK, 'Cobrança do link'),
      ...rotasDaCobranca(ID_DO_PUSH, 'Cobrança do push'),
      'GET /api/v1/acesso/app/sessao/': async () => {
        await espera
        return sessaoAtual()()
      },
    }),
  )
  jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => falsa.fetch(entrada as Request))
  await renderRouter('./src/app', { initialUrl: '/' })
  expect(screen.getByTestId('abertura')).toBeOnTheScreen()
  const pediu = (id: string) =>
    falsa.pedidos.filter((pedido) => pedido.rota === `GET /api/v1/financeiro/cobrancas/${id}/`).length
  return { pediu, confirmar: () => act(async () => confirmar()) }
}

describe('link tocado enquanto o app abre', () => {
  it('antes de a navegação existir, espera a sessão e abre o item', async () => {
    // O que o roteador faz com o link nesse ponto: passa pelo gancho e, sem navegação, o descarta.
    redirectSystemPath({ path: LINK, initial: false })
    const { confirmar } = await abrirConferindo()
    await confirmar()
    expect(await screen.findByRole('header', { name: 'Cobrança do link' })).toBeOnTheScreen()
    expect(screen).toHavePathname(`/cobranca/${ID_DO_LINK}`)
  })

  it('com a sessão sendo conferida, abre o item uma vez só', async () => {
    const { confirmar, pediu } = await abrirConferindo()
    await act(async () => receberLink(LINK))
    expect(pediu(ID_DO_LINK)).toBe(0)
    await confirmar()
    expect(await screen.findByRole('header', { name: 'Cobrança do link' })).toBeOnTheScreen()
    expect(screen.getAllByRole('header', { name: 'Cobrança do link' })).toHaveLength(1)
    expect(pediu(ID_DO_LINK)).toBe(1)
  })

  it('vale mais que o push que abriu o app', async () => {
    definirNotificacoes({ ultimoToque: AVISO.id })
    const { confirmar, pediu } = await abrirConferindo()
    await act(async () => receberLink(LINK))
    await confirmar()
    expect(await screen.findByRole('header', { name: 'Cobrança do link' })).toBeOnTheScreen()
    expect(pediu(ID_DO_PUSH)).toBe(0)
  })

  it('perde para o push tocado depois dele', async () => {
    const { confirmar, pediu } = await abrirConferindo()
    await act(async () => receberLink(LINK))
    await act(async () => tocarNoAviso(AVISO.id))
    await confirmar()
    await waitFor(() => expect(screen).toHavePathname(`/cobranca/${ID_DO_PUSH}`))
    expect(pediu(ID_DO_LINK)).toBe(0)
  })
})
