import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { focusManager } from '@tanstack/react-query'

import {
  apiFalsa,
  erroDaApi,
  json,
  semConteudo,
  sessaoAtual,
  USUARIO_A,
  type Responder,
} from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { marcaDoClube } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ACOES = 'GET /api/v1/aprovacoes/acoes/'
const FILA = 'GET /api/v1/aprovacoes/fila/'
const VE = () => json(200, { acoes: ['ver_solicitacoes'] })
const NAO_VE = () => json(200, { acoes: [] })

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
  // Volta ao padrão do gerenciador de foco, para o caso seguinte não herdar o foco simulado.
  focusManager.setFocused(undefined)
})

// O usuário dos testes não tem cargo nem papel de admin: o que decide a aba é só a resposta da API.
function api(extras: Record<string, Responder> = {}) {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual({ ...USUARIO_A, admin: false, tem_cargo: false }),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
    'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 0, mais_recente_id: null }),
    ...extras,
  })
}

async function abrirDentro(falsa: ReturnType<typeof apiFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
}

const abaDeAprovacoes = () => screen.queryByRole('tab', { name: 'Aprovações' })

function nomesDasAbas(): string[] {
  return screen.getAllByRole('tab').map((aba) => String(aba.props.accessibilityLabel))
}

describe('aba de aprovações', () => {
  it('aparece entre Início e Notificações quando a API devolve ver_solicitacoes', async () => {
    await abrirDentro(api({ [ACOES]: VE }))
    expect(await screen.findByRole('tab', { name: 'Aprovações' })).toBeOnTheScreen()
    const abas = nomesDasAbas()
    expect(abas.indexOf('Aprovações')).toBe(abas.indexOf('Início') + 1)
    expect(abas.indexOf('Financeiro')).toBe(abas.indexOf('Aprovações') + 1)
    expect(abas.indexOf('Notificações')).toBe(abas.indexOf('Financeiro') + 1)
  })

  it('não aparece quando a API devolve a lista vazia', async () => {
    const falsa = api({ [ACOES]: NAO_VE })
    await abrirDentro(falsa)
    await waitFor(() => expect(falsa.pedidos.some((pedido) => pedido.rota === ACOES)).toBe(true))
    expect(abaDeAprovacoes()).toBeNull()
  })

  it('com a consulta falhando sem resposta anterior, não aparece; aparece quando a rede volta', async () => {
    const falsa = api()
    await abrirDentro(falsa)
    await waitFor(() => expect(falsa.pedidos.some((pedido) => pedido.rota === ACOES)).toBe(true))
    expect(abaDeAprovacoes()).toBeNull()
    falsa.rotas[ACOES] = VE
    await act(async () => definirRede(false))
    await act(async () => definirRede(true))
    expect(await screen.findByRole('tab', { name: 'Aprovações' })).toBeOnTheScreen()
  })

  it('com a consulta falhando, aparece na volta ao primeiro plano, sem reabrir o app', async () => {
    const falsa = api({ [ACOES]: erroDaApi(500, 'INTERNAL_ERROR') })
    await abrirDentro(falsa)
    await waitFor(() => expect(falsa.pedidos.some((pedido) => pedido.rota === ACOES)).toBe(true))
    expect(abaDeAprovacoes()).toBeNull()
    falsa.rotas[ACOES] = VE
    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    expect(await screen.findByRole('tab', { name: 'Aprovações' })).toBeOnTheScreen()
  })

  it('uma recusa por permissão na área consulta as ações de novo, e a aba some', async () => {
    const falsa = api({ [ACOES]: VE, [FILA]: erroDaApi(403, 'PERMISSION_DENIED') })
    await abrirDentro(falsa)
    const consultasDasAcoes = () => falsa.pedidos.filter((pedido) => pedido.rota === ACOES).length
    const aba = await screen.findByRole('tab', { name: 'Aprovações' })
    const antes = consultasDasAcoes()
    // A nova resposta das ações espera, para a mensagem da recusa ser vista antes de a aba sumir.
    let liberar: () => void = () => undefined
    falsa.rotas[ACOES] = () => new Promise((resolver) => (liberar = () => resolver(NAO_VE())))
    await fireEvent.press(aba)
    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeOnTheScreen()
    await waitFor(() => expect(consultasDasAcoes()).toBeGreaterThan(antes))
    await act(async () => liberar())
    await waitFor(() => expect(abaDeAprovacoes()).toBeNull())
  })
})
