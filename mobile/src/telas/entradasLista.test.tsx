import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  CATEGORIA_PATROCINIO,
  entradaFalsa,
  resumoDeEntradas,
  rotasDeEntradas,
} from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const ENTRADAS = 'GET /api/v1/financeiro/entradas/'
const RESUMO = 'GET /api/v1/financeiro/entradas/resumo/'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function criarApi(rotas: Record<string, Responder>, acoes = ['ver_entradas']) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes }),
      ...rotas,
    }),
  )
}

async function abrirEntradas(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Entradas' }))
}

const ultimo = (falsa: ReturnType<typeof apiFinanceiroFalsa>, rota: string) =>
  falsa.pedidos.filter((p) => p.rota === rota).at(-1)

describe('lista de entradas (RF-071, RF-164)', () => {
  it('mostra o resumo pronto da API e os dados de cada entrada, com a indicação de devolução', async () => {
    const normal = entradaFalsa()
    const devolucao = entradaFalsa({
      id: '0190f000-0000-7000-8000-000000000002',
      tipo: 'DEVOLUCAO',
      origem: 'Devolução de compra',
      categoria_nome: CATEGORIA_PATROCINIO.nome,
      valor: '80.5',
      data: '2026-12-07',
      situacao: 'VALIDADA',
    })
    const falsa = criarApi(rotasDeEntradas([normal, devolucao], { [RESUMO]: resumoDeEntradas('1580.50', 2) }))
    await abrirEntradas(falsa)

    const resumo = within(await screen.findByTestId('entradas-resumo'))
    expect(resumo.getByText('Total validado (2)')).toBeOnTheScreen()
    expect(resumo.getByText('R$ 1.580,50')).toBeOnTheScreen()
    const item = await screen.findByTestId(`entrada-${normal.id}`)
    expect(within(item).getByText('Rifa de Natal')).toBeOnTheScreen()
    expect(within(item).getByText('Mensalidade')).toBeOnTheScreen()
    expect(within(item).getByText('R$ 1.500,00')).toBeOnTheScreen()
    expect(within(item).getByText('05/12/2026')).toBeOnTheScreen()
    expect(within(item).getByText('Em validação')).toBeOnTheScreen()
    expect(within(item).queryByText('Devolução vinculada a uma saída')).toBeNull()

    const itemDevolucao = screen.getByTestId(`entrada-${devolucao.id}`)
    expect(within(itemDevolucao).getByText('R$ 80,50')).toBeOnTheScreen()
    expect(within(itemDevolucao).getByText('Validada')).toBeOnTheScreen()
    expect(within(itemDevolucao).getByText('Devolução vinculada a uma saída')).toBeOnTheScreen()
    expect(String(itemDevolucao.props.accessibilityLabel)).toContain('Devolução vinculada a uma saída')

    expect(ultimo(falsa, ENTRADAS)?.parametros.get('limite')).toBe('20')
    expect(ultimo(falsa, ENTRADAS)?.autorizacao).toBe('Bearer cma_guardado')
  })

  it('mostra o erro do resumo sem travar a lista', async () => {
    const falsa = criarApi(
      rotasDeEntradas([entradaFalsa()], { [RESUMO]: erroDaApi(500, 'INTERNAL_ERROR', 'Falha interna.') }),
    )
    await abrirEntradas(falsa)

    expect(await screen.findByTestId(`entrada-${entradaFalsa().id}`)).toBeOnTheScreen()
    const cartao = screen.getByTestId('entradas-resumo')
    expect(within(cartao).getByText('Falha interna.')).toBeOnTheScreen()
  })

  it('com o resumo já na tela, a recarga que falha mostra o erro junto do total', async () => {
    const falsa = criarApi(rotasDeEntradas([entradaFalsa()], { [RESUMO]: resumoDeEntradas('10.00', 1) }))
    await abrirEntradas(falsa)
    await screen.findByText('R$ 10,00')
    falsa.rotas[RESUMO] = erroDaApi(500, 'CODIGO_SEM_TEXTO', 'Falha ao recarregar.')
    await act(async () => screen.getByTestId('entradas-lista').props.refreshControl.props.onRefresh())

    expect(await screen.findByText('Falha ao recarregar.')).toBeOnTheScreen()
    expect(screen.getByText('R$ 10,00')).toBeOnTheScreen()
  })

  it('mostra a lista vazia', async () => {
    await abrirEntradas(criarApi(rotasDeEntradas([])))
    expect(await screen.findByText('Nenhuma entrada encontrada.')).toBeOnTheScreen()
  })

  it('carrega mais 20 com o cursor antes igual ao último item', async () => {
    const primeira = entradaFalsa()
    const segunda = entradaFalsa({ id: '0190f000-0000-7000-8000-000000000009', origem: 'Bazar' })
    const falsa = criarApi(
      rotasDeEntradas([], {
        [ENTRADAS]: (pedido) => {
          const antes = new URL(pedido.url).searchParams.get('antes')
          if (!antes) return json(200, { itens: [primeira], tem_mais: true })
          return json(200, { itens: [segunda], tem_mais: false })
        },
      }),
    )
    await abrirEntradas(falsa)

    await screen.findByTestId(`entrada-${primeira.id}`)
    await fireEvent.press(screen.getByTestId('entradas-carregar-mais'))
    expect(await screen.findByTestId(`entrada-${segunda.id}`)).toBeOnTheScreen()
    expect(ultimo(falsa, ENTRADAS)?.parametros.get('antes')).toBe(primeira.id)
    expect(ultimo(falsa, ENTRADAS)?.parametros.get('limite')).toBe('20')
    expect(screen.queryByTestId('entradas-carregar-mais')).toBeNull()
  })

  it('puxar para atualizar consulta de novo a lista e o resumo', async () => {
    const falsa = criarApi(rotasDeEntradas([entradaFalsa()]))
    await abrirEntradas(falsa)
    await screen.findByTestId(`entrada-${entradaFalsa().id}`)
    const contar = (rota: string) => falsa.pedidos.filter((p) => p.rota === rota).length
    const [lista, resumo] = [contar(ENTRADAS), contar(RESUMO)]

    falsa.rotas[RESUMO] = resumoDeEntradas('10.00', 1)
    await act(async () => {
      screen.getByTestId('entradas-lista').props.refreshControl.props.onRefresh()
    })

    expect(await screen.findByText('Total validado (1)')).toBeOnTheScreen()
    expect(within(screen.getByTestId('entradas-resumo')).getByText('R$ 10,00')).toBeOnTheScreen()
    expect(contar(ENTRADAS)).toBeGreaterThan(lista)
    expect(contar(RESUMO)).toBeGreaterThan(resumo)
  })

  it('aplica Situação, Categoria, De e Até na lista e só Categoria, De e Até no resumo', async () => {
    const falsa = criarApi(rotasDeEntradas([entradaFalsa()]))
    await abrirEntradas(falsa)
    await screen.findByTestId(`entrada-${entradaFalsa().id}`)

    await fireEvent.press(screen.getByTestId('entradas-filtros'))
    await fireEvent.press(screen.getByRole('radio', { name: 'Validada' }))
    await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_PATROCINIO.nome }))
    await fireEvent.changeText(screen.getByTestId('entradas-filtro-de'), '01/12/2026')
    await fireEvent.changeText(screen.getByTestId('entradas-filtro-ate'), '31/12/2026')

    await waitFor(() => expect(ultimo(falsa, ENTRADAS)?.parametros.get('ate')).toBe('2026-12-31'))
    const lista = ultimo(falsa, ENTRADAS)?.parametros
    expect(lista?.get('situacao')).toBe('VALIDADA')
    expect(lista?.get('categoria_id')).toBe(CATEGORIA_PATROCINIO.id)
    expect(lista?.get('de')).toBe('2026-12-01')
    expect(lista?.get('antes')).toBeNull()
    const resumo = ultimo(falsa, RESUMO)?.parametros
    expect(resumo?.get('situacao')).toBeNull()
    expect(resumo?.get('categoria_id')).toBe(CATEGORIA_PATROCINIO.id)
    expect(resumo?.get('de')).toBe('2026-12-01')
    expect(resumo?.get('ate')).toBe('2026-12-31')
    expect(screen.getByTestId('entradas-filtros').props.accessibilityLabel).toBe('Filtros (4)')

    await fireEvent.press(screen.getByTestId('entradas-limpar-filtros'))
    await waitFor(() => expect(ultimo(falsa, ENTRADAS)?.parametros.get('situacao')).toBeNull())
    expect(ultimo(falsa, ENTRADAS)?.parametros.get('categoria_id')).toBeNull()
    expect(ultimo(falsa, RESUMO)?.parametros.get('de')).toBeNull()
    expect(screen.getByTestId('entradas-filtros').props.accessibilityLabel).toBe('Filtros')
  })

  it('tocar num item abre o detalhe da entrada', async () => {
    const entrada = entradaFalsa()
    const falsa = criarApi(
      rotasDeEntradas([entrada], {
        [`GET /api/v1/financeiro/entradas/${entrada.id}/`]: () => json(200, entrada),
        [`GET /api/v1/financeiro/entradas/${entrada.id}/historico/`]: () => json(200, []),
      }),
    )
    await abrirEntradas(falsa)

    await fireEvent.press(await screen.findByTestId(`entrada-${entrada.id}`))
    expect(await screen.findByRole('header', { name: 'Entrada' })).toBeOnTheScreen()
  })
})
