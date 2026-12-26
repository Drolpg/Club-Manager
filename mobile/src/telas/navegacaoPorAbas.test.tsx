// Cada aba tem a sua pilha: o item abre na aba em que a pessoa está, e a aba guarda o lugar dela.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { DeviceEventEmitter } from 'react-native'

import { json, type Responder } from '@/test/apiFalsa'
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

const ID_DO_LINK = '0190e000-0000-7000-8000-0000000000a1'
const ID_DO_PUSH = '0190e000-0000-7000-8000-0000000000a2'
const LINK = `clubmanager://cobranca/${ID_DO_LINK}`
const AVISO = notificacao({ titulo: 'Nova cobrança', item_tipo: 'cobranca', item_id: ID_DO_PUSH })

beforeAll(ouvirLinks)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  definirLinks({ daIntencao: null, ultimo: null })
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

async function abrir(initialUrl = '/') {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...caixaFalsa([AVISO]).rotas,
      ...rotasDaCobranca(ID_DO_LINK, 'Cobrança do link'),
      ...rotasDaCobranca(ID_DO_PUSH, 'Cobrança do push'),
    }),
  )
  jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => falsa.fetch(entrada as Request))
  await renderRouter('./src/app', { initialUrl })
  return falsa
}

const naAba = (nome: string | RegExp) => screen.findByRole('tab', { name: nome, selected: true })
const tocarNaAba = (nome: string | RegExp) => fireEvent.press(screen.getByRole('tab', { name: nome }))
const item = (nome: string) => screen.findByRole('header', { name: nome })
const voltar = () => fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
const caixa = () => screen.findByRole('button', { name: 'Marcar todas como lidas' })
const em = (caminho: string) => waitFor(() => expect(screen).toHavePathname(caminho))
const link = () => act(async () => receberLink(LINK))

describe('link', () => {
  it('com o app fechado, abre no Início, e "Voltar" leva ao Início', async () => {
    definirLinks({ daIntencao: LINK, ultimo: LINK })
    await abrir(LINK)

    expect(await item('Cobrança do link')).toBeOnTheScreen()
    expect(await naAba('Início')).toBeOnTheScreen()
    await voltar()
    expect(await screen.findByText(/^Olá/)).toBeOnTheScreen()
    expect(screen).toHavePathname('/')
  })

  it('com o app fechado, a solicitação não abre na aba escondida de aprovações', async () => {
    definirLinks({ daIntencao: null, ultimo: `clubmanager://solicitacao/${ID_DO_LINK}` })
    await abrir()

    expect(await naAba('Início')).toBeOnTheScreen()
    expect(screen).toHavePathname(`/solicitacao/${ID_DO_LINK}`)
  })

  it('com o app fechado, o link da raiz de uma aba abre nela', async () => {
    definirLinks({ daIntencao: null, ultimo: 'clubmanager://financeiro?opcao=minhas' })
    await abrir()

    expect(await naAba('Financeiro')).toBeOnTheScreen()
    expect(screen).toHavePathname('/financeiro')
  })

  it('com o app aberto, abre na aba atual, e "Voltar" fica nela', async () => {
    await abrir()
    await screen.findByText(/^Olá/)
    await tocarNaAba('Financeiro')
    await em('/financeiro')

    await link()

    expect(await item('Cobrança do link')).toBeOnTheScreen()
    expect(await naAba('Financeiro')).toBeOnTheScreen()
    await voltar()
    await em('/financeiro')
  })

  it('sem sessão, o link de uma tela interna leva à entrada', async () => {
    guardado.delete('cm.token')
    definirLinks({ daIntencao: LINK, ultimo: LINK })
    const falsa = await abrir(LINK)

    await em('/entrar')
    expect(screen.queryByTestId('barra-de-abas')).toBeNull()
    expect(falsa.pedidos.some((pedido) => pedido.rota.includes(ID_DO_LINK))).toBe(false)
  })
})

describe('push', () => {
  it.each([
    ['com o app fechado', true],
    ['com o app aberto em outra aba', false],
  ])('%s, abre o item em Avisos, e "Voltar" leva à caixa', async (_caso, fechado) => {
    if (fechado) definirNotificacoes({ ultimoToque: AVISO.id })
    await abrir()
    if (!fechado) {
      await screen.findByText(/^Olá/)
      await tocarNaAba('Financeiro')
      await act(async () => tocarNoAviso(AVISO.id))
    }

    expect(await item('Cobrança do push')).toBeOnTheScreen()
    expect(await naAba(/^Avisos/)).toBeOnTheScreen()
    await voltar()
    expect(await caixa()).toBeOnTheScreen()
  })

  it('o link que chega depois do push abre o item dele', async () => {
    await abrir()
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(AVISO.id))
    await item('Cobrança do push')

    await link()

    expect(await item('Cobrança do link')).toBeOnTheScreen()
    expect(screen).toHavePathname(`/cobranca/${ID_DO_LINK}`)
  })
})

describe('abas', () => {
  it('trocar de aba e voltar mantém a tela e o que foi digitado', async () => {
    await abrir()
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/comunicado/novo'))
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Reunião de janeiro')

    await tocarNaAba('Financeiro')
    await em('/financeiro')
    await tocarNaAba('Início')

    await em('/comunicado/novo')
    expect(screen.getByLabelText('Título')).toHaveDisplayValue('Reunião de janeiro')
  })

  it('tocar na aba ativa volta ao início dela, e as outras ficam onde estavam', async () => {
    await abrir()
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/feed'))
    await act(async () => router.push('/comunicado/novo'))
    await tocarNaAba('Mais')
    await em('/mais')
    await act(async () => router.push('/aparelhos'))

    await tocarNaAba('Mais')
    await em('/mais')

    await tocarNaAba('Início')
    await em('/comunicado/novo')
    await tocarNaAba('Início')
    await em('/')
    expect(screen.queryByTestId('publicar-comunicado', { includeHiddenElements: true })).toBeNull()
  })

  it('o atalho para o início de outra aba fecha o que estava aberto nela, sem segunda cópia', async () => {
    await abrir()
    await screen.findByText(/^Olá/)
    await tocarNaAba('Financeiro')
    await act(async () => router.push(`/cobranca/${ID_DO_LINK}`))
    await item('Cobrança do link')
    await tocarNaAba('Início')

    await fireEvent.press(await screen.findByTestId('atalho-cobrancas'))

    expect(await naAba('Financeiro')).toBeOnTheScreen()
    await em('/financeiro')
    expect(screen.queryByTestId('detalhe-da-cobranca', { includeHiddenElements: true })).toBeNull()
  })

  it('o sino leva à caixa, sem a notificação que estava aberta', async () => {
    await abrir()
    await screen.findByText(/^Olá/)
    await act(async () => tocarNoAviso(AVISO.id))
    await item('Cobrança do push')
    await tocarNaAba('Início')

    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir notificações' }))

    expect(await caixa()).toBeOnTheScreen()
    expect(screen.queryByTestId('detalhe-da-cobranca', { includeHiddenElements: true })).toBeNull()
  })

  it('com o teclado aberto, a barra sai para não cobrir o campo, e volta quando ele fecha', async () => {
    await abrir()
    await screen.findByText(/^Olá/)
    await act(async () => router.push('/comunicado/novo'))
    const campo = await screen.findByLabelText('Título')
    await fireEvent.changeText(campo, 'Reunião')

    await act(async () => DeviceEventEmitter.emit('keyboardDidShow', {}))
    expect(screen.queryByTestId('barra-de-abas')).toBeNull()
    expect(screen.getByLabelText('Título')).toHaveDisplayValue('Reunião')

    await act(async () => DeviceEventEmitter.emit('keyboardDidHide', {}))
    expect(screen.getByTestId('barra-de-abas')).toBeOnTheScreen()
  })
})
