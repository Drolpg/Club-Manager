// Um toque preenche o período; os campos continuam editáveis e o corpo do pedido não muda de forma.
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { json } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import { apiDeEventos, LISTA_DE_EVENTOS } from '@/test/eventosFalsos'
import { apiFinanceiroFalsa, paginaDeCobrancas, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { abrirRelatorios, apiDosRelatorios, escolher, naFila, PEDIR } from '@/test/relatoriosFalsos'
import { fixarHoje } from '@/test/relogio'
import { rotasDeSaidas } from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  fixarHoje(2026, 12, 26)
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

const TODOS = ['Últimos 7 dias', 'Este mês', 'Mês passado', 'Este ano', 'Últimos 12 meses']
const pronto = (name: string) => screen.getByRole('button', { name })
const marcados = () => TODOS.filter((nome) => screen.queryByRole('button', { name: nome, selected: true }))
const valor = (campo: string) => screen.getByTestId(campo).props.value

async function abrir() {
  const api = apiDosRelatorios({ [PEDIR]: () => json(202, naFila(1)) })
  await abrirRelatorios(api)
  await screen.findByRole('radio', { name: 'Extrato' })
  return api
}

async function pedido(api: Awaited<ReturnType<typeof abrir>>) {
  const pedidos = () => api.pedidos.filter(({ rota }) => rota === PEDIR)
  await fireEvent.press(pronto('Pedir'))
  await waitFor(() => expect(pedidos()).toHaveLength(1))
  return (pedidos()[0]!.corpo as { parametros: unknown }).parametros
}

describe('nos relatórios', () => {
  it('um toque preenche, marca só o escolhido e vai no formato de sempre', async () => {
    const api = await abrir()
    expect(marcados()).toEqual([])
    await fireEvent.press(pronto('Mês passado'))
    expect([valor('relatorio-de'), valor('relatorio-ate')]).toEqual(['01/11/2026', '30/11/2026'])
    expect(marcados()).toEqual(['Mês passado'])
    expect(await pedido(api)).toEqual({ de: '2026-11-01', ate: '2026-11-30' })
  })

  it('limpa o "Mês", que ganharia do período', async () => {
    const api = await abrir()
    await fireEvent.changeText(screen.getByTestId('relatorio-mes'), '102026')
    await fireEvent.press(pronto('Últimos 7 dias'))
    expect(valor('relatorio-mes')).toBe('')
    expect(await pedido(api)).toEqual({ de: '2026-12-20', ate: '2026-12-26' })
  })

  it('a marca sai quando a data muda, e quando o "Mês" toma o lugar', async () => {
    await abrir()
    await fireEvent.press(pronto('Este mês'))
    await fireEvent.changeText(screen.getByTestId('relatorio-ate'), '30/12/2026')
    expect(marcados()).toEqual([])
    expect(valor('relatorio-de')).toBe('01/12/2026')

    await fireEvent.press(pronto('Este mês'))
    expect(marcados()).toEqual(['Este mês'])
    await fireEvent.changeText(screen.getByTestId('relatorio-mes'), '102026')
    expect(marcados()).toEqual([])
  })

  it('por mês, só o ano e os 12 meses; em dezembro coincidem, e só o tocado fica marcado', async () => {
    const api = await abrir()
    await escolher('Fluxo de caixa')
    for (const nome of ['Últimos 7 dias', 'Este mês', 'Mês passado']) {
      expect(screen.queryByRole('button', { name: nome })).toBeNull()
    }
    await fireEvent.press(pronto('Últimos 12 meses'))
    expect(marcados()).toEqual(['Últimos 12 meses'])
    await fireEvent.press(pronto('Este ano'))
    expect(marcados()).toEqual(['Este ano'])
    expect(await pedido(api)).toEqual({ de: '2026-01', ate: '2026-12' })
  })

  it('sem período não há prontos, e trocar o tipo desmarca', async () => {
    await abrir()
    await fireEvent.press(pronto('Este ano'))
    await escolher('Prestação de contas')
    expect(marcados()).toEqual([])
    await escolher('Meus dados')
    for (const nome of TODOS) expect(screen.queryByRole('button', { name: nome })).toBeNull()
  })

  it('cada um tem alvo de 44, e a linha quebra em vez de cortar', async () => {
    await abrir()
    for (const nome of TODOS) {
      expect(StyleSheet.flatten(pronto(nome).props.style)).toMatchObject({ minHeight: 44 })
    }
    expect(StyleSheet.flatten(screen.getByTestId('periodos-prontos').props.style).flexWrap).toBe('wrap')
  })
})

it.each([
  ['Gestão', 'cobrancas', 'ver_cobrancas'],
  ['Entradas', 'entradas', 'ver_entradas'],
  ['Saídas', 'saidas', 'ver_saidas'],
  ['Lançamentos', 'lancamentos', 'ver_lancamentos'],
])('nos filtros de %s, um toque muda as duas datas num pedido só', async (aba, prefixo, acao) => {
  const api = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...rotasDeEntradas(),
      ...rotasDeSaidas(),
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: [acao] }),
      'GET /api/v1/financeiro/cobrancas/': paginaDeCobrancas([]),
      'GET /api/v1/financeiro/lancamentos/': () => json(200, { itens: [], tem_mais: false }),
    }),
  )
  await abrirApp(api)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: aba }))
  await fireEvent.press(await screen.findByTestId(`${prefixo}-filtros`))
  await fireEvent.press(pronto('Mês passado'))

  const consultas = () =>
    api.pedidos
      .filter(({ rota }) => rota === `GET /api/v1/financeiro/${prefixo}/`)
      .map(({ parametros }) => [parametros.get('de'), parametros.get('ate')])
  await waitFor(() => expect(consultas().at(-1)).toEqual(['2026-11-01', '2026-11-30']))
  expect(consultas().filter(([de, ate]) => (de === null) !== (ate === null))).toEqual([])
  expect(marcados()).toEqual(['Mês passado'])
})

it('nos filtros de todos os eventos, um toque muda as duas datas num pedido só', async () => {
  const api = apiDeEventos(['ver_eventos'])
  await abrirApp(api)
  await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Todos os eventos' }))
  await fireEvent.press(await screen.findByTestId('eventos-filtros'))
  await fireEvent.press(pronto('Este mês'))

  const consultas = () =>
    api.pedidos
      .filter(({ rota }) => rota === LISTA_DE_EVENTOS)
      .map(({ parametros }) => [parametros.get('de'), parametros.get('ate')])
  await waitFor(() => expect(consultas().at(-1)).toEqual(['2026-12-01', '2026-12-31']))
  expect(consultas().filter(([de, ate]) => (de === null) !== (ate === null))).toEqual([])
  expect(marcados()).toEqual(['Este mês'])
})
