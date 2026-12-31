// "Diretor desativado com saídas em aberto" e "com cobranças em aberto" falam de várias: abrem a lista delas, na
// aba Financeiro.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes, tocarNoAviso } from '@/test/notificacoesFalsas'
import { rotasDeSaidas, saidaFalsa } from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const aviso = (tipo: string) =>
  notificacao({ tipo, titulo: 'Diretor desativado', item_tipo: 'diretor_desativado', caminho: '/saidas' })
const DE_SAIDAS = aviso('financeiro.diretor_desativado_com_saidas')
const DE_COBRANCAS = aviso('financeiro.diretor_desativado_com_cobrancas')

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const criarApi = (item = DE_SAIDAS) =>
  apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...caixaFalsa([item]).rotas,
      ...rotasDeSaidas([saidaFalsa()]),
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas', 'ver_cobrancas'] }),
    }),
  )

async function conferirLista(opcao = 'saidas') {
  await waitFor(() => expect(screen).toHavePathname('/financeiro'))
  await waitFor(() => expect(screen.getByTestId(`financeiro-opcao-${opcao}`)).toBeSelected())
}

/** A aba Avisos tem de estar na caixa: a notificação aberta levaria à lista de novo. */
async function conferirCaixaEmAvisos() {
  await fireEvent.press(screen.getByRole('tab', { name: /^Avisos/ }))
  expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  expect(screen).toHavePathname('/notificacoes')
}

async function abrirPelaCaixa() {
  await screen.findByText(/^Olá/)
  await fireEvent.press(screen.getByRole('tab', { name: /^Avisos/ }))
  await fireEvent.press(await screen.findByText('Diretor desativado'))
}

describe('aviso de diretor desativado com saídas em aberto (RF-160)', () => {
  it('pela caixa, é lido e abre a lista de saídas; a aba Avisos volta à caixa', async () => {
    const falsa = criarApi()
    await abrirApp(falsa)
    await abrirPelaCaixa()

    await conferirLista()
    const rotas = falsa.pedidos.map((pedido) => pedido.rota)
    expect(rotas).toContain(`POST /api/v1/notificacoes/${DE_SAIDAS.id}/ler/`)
    expect(rotas).toContain('GET /api/v1/financeiro/saidas/')
    await conferirCaixaEmAvisos()
  })

  it('pelo push, abre a lista de saídas; a aba Avisos volta à caixa', async () => {
    await abrirApp(criarApi())
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(DE_SAIDAS.id))

    await conferirLista()
    await conferirCaixaEmAvisos()
  })

  it('o de cobranças abre a lista de cobranças do clube, pela caixa e pelo push', async () => {
    await abrirApp(criarApi(DE_COBRANCAS))
    await abrirPelaCaixa()
    await conferirLista('gestao')
    await conferirCaixaEmAvisos()

    await act(async () => tocarNoAviso(DE_COBRANCAS.id))
    await conferirLista('gestao')
    await conferirCaixaEmAvisos()
  })
})
