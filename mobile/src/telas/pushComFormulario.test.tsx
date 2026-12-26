// O push que chega com algo aberto em Avisos leva ao item numa navegação só: nada do que estava aberto fecha, e
// a pergunta de descarte só aparece quando a pessoa sai mesmo do formulário.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { caixaFalsa, notificacao } from '@/test/caixaFalsa'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { definirNotificacoes, limparNotificacoes, tocarNoAviso } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ID_ABERTA = '0190e000-0000-7000-8000-0000000000b1'
const ID_DO_PUSH = '0190e000-0000-7000-8000-0000000000b2'
const ID_QUE_NAO_EXISTE = '0190a0b0-0000-7000-8000-00000000ffff'
const AVISO = notificacao({ titulo: 'Nova cobrança', item_tipo: 'cobranca', item_id: ID_DO_PUSH })
const TEXTO = 'Já paguei em mãos'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const pergunta = () => screen.queryByText('Descartar o que você preencheu?')
const responder = (nome: string) => fireEvent.press(screen.getByRole('button', { name: nome }))
const voltar = () => fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
const em = (caminho: string) => waitFor(() => expect(screen).toHavePathname(caminho))
const item = (nome: string) => screen.findByRole('header', { name: nome })
const push = (id = AVISO.id) => act(async () => tocarNoAviso(id))
const escoar = () => act(async () => void (await jest.advanceTimersByTimeAsync(500)))
const soNaoLidas = () => screen.getByTestId('caixa-so-nao-lidas')

function rotasDaCobranca(id: string, descricao: string): Record<string, Responder> {
  return {
    [`GET /api/v1/financeiro/cobrancas/${id}/`]: () =>
      json(200, detalheDaCobranca({ id, descricao, acoes: ['questionar'] })),
    [`GET /api/v1/financeiro/cobrancas/${id}/historico/`]: () => json(200, []),
  }
}

const abrir = () =>
  abrirApp(
    apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...caixaFalsa([AVISO]).rotas,
        [`POST /api/v1/notificacoes/${ID_QUE_NAO_EXISTE}/ler/`]: () =>
          json(404, { error: { code: 'NOT_FOUND', message: 'Não encontrada.', details: null } }),
        ...rotasDaCobranca(ID_ABERTA, 'Cobrança aberta'),
        ...rotasDaCobranca(ID_DO_PUSH, 'Cobrança do push'),
      }),
    ),
  )

async function caixaComSoNaoLidas() {
  await abrir()
  await screen.findByText(/^Olá/)
  await fireEvent.press(screen.getByRole('tab', { name: /^Avisos/ }))
  await em('/notificacoes')
  await fireEvent(await screen.findByTestId('caixa-so-nao-lidas'), 'valueChange', true)
  expect(soNaoLidas()).toBeChecked()
}

async function formularioPreenchidoEmAvisos() {
  await caixaComSoNaoLidas()
  await act(async () => router.push(`/cobranca/${ID_ABERTA}`))
  await fireEvent.press(await screen.findByTestId('acao-cobranca-questionar'))
  await fireEvent.changeText(await screen.findByLabelText('Justificativa'), TEXTO)
}

describe('push com formulário preenchido em Avisos', () => {
  it.each([
    ['continuar mantém o texto', 'Continuar preenchendo'],
    ['descartar leva à mesma caixa', 'Descartar'],
  ])('abre o item sem perguntar; ao sair do formulário, %s', async (_caso, resposta) => {
    await formularioPreenchidoEmAvisos()

    await push()

    expect(await item('Cobrança do push')).toBeOnTheScreen()
    await escoar()
    expect(screen).toHavePathname(`/cobranca/${ID_DO_PUSH}`)
    expect(pergunta()).toBeNull()

    // "Voltar" do item encontra o formulário como estava, sem a notificação no meio.
    await voltar()
    await em(`/cobranca/${ID_ABERTA}`)
    expect(screen.getByLabelText('Justificativa')).toHaveDisplayValue(TEXTO)
    await voltar()
    await waitFor(() => expect(pergunta()).toBeOnTheScreen())
    await responder(resposta)

    expect(pergunta()).toBeNull()
    if (resposta === 'Descartar') {
      await em('/notificacoes')
      expect(soNaoLidas()).toBeChecked()
    } else {
      expect(screen).toHavePathname(`/cobranca/${ID_ABERTA}`)
      expect(screen.getByLabelText('Justificativa')).toHaveDisplayValue(TEXTO)
    }
  })

  it('o aviso que não existe mais some, e o formulário volta como estava', async () => {
    await formularioPreenchidoEmAvisos()

    await push(ID_QUE_NAO_EXISTE)
    await escoar()

    await em(`/cobranca/${ID_ABERTA}`)
    expect(pergunta()).toBeNull()
    expect(screen.getByLabelText('Justificativa')).toHaveDisplayValue(TEXTO)
  })
})

describe('o app aberto pelo push', () => {
  it('"Voltar" do item chega à caixa', async () => {
    definirNotificacoes({ ultimoToque: AVISO.id })
    await abrir()
    await item('Cobrança do push')

    await voltar()

    await em('/notificacoes')
    expect(await screen.findByRole('button', { name: 'Marcar todas como lidas' })).toBeOnTheScreen()
  })

  it('com um aviso que não existe, fica a caixa', async () => {
    definirNotificacoes({ ultimoToque: ID_QUE_NAO_EXISTE })
    await abrir()

    await em('/notificacoes')
  })
})

it('o aviso que não existe mais volta à mesma caixa, e não a outra por cima', async () => {
  await caixaComSoNaoLidas()

  await push(ID_QUE_NAO_EXISTE)
  await escoar()

  await em('/notificacoes')
  expect(screen.getAllByTestId('caixa-so-nao-lidas', { includeHiddenElements: true })).toHaveLength(1)
  expect(soNaoLidas()).toBeChecked()
})
