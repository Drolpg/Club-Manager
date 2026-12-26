import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { apiFinanceiroFalsa, PESSOA_BRUNO, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  CATEGORIA_TRANSPORTE,
  paginaDeSaidas,
  rotasDeSaidas,
  saidaFalsa,
  SETOR_FUTEBOL,
} from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const SAIDAS = 'GET /api/v1/financeiro/saidas/'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

function criarApi(extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas'] }),
      ...rotasDeSaidas([saidaFalsa()]),
      ...extras,
    }),
  )
}

async function abrirSaidas(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Saídas' }))
}

function pedidosDaLista(falsa: ReturnType<typeof apiFinanceiroFalsa>) {
  return falsa.pedidos.filter((p) => p.rota === SAIDAS)
}

describe('lista de saídas (RF-165, RF-126, RF-127)', () => {
  it('mostra o caixa da API e cada saída com os valores como vieram', async () => {
    await abrirSaidas(
      criarApi({
        [SAIDAS]: paginaDeSaidas([
          saidaFalsa({ em_atraso: true, situacao: 'RECURSO_ENVIADO', total_enviado: '300.00' }),
        ]),
      }),
    )

    const caixa = await screen.findByTestId('visao-do-caixa')
    expect(within(caixa).getByText('R$ 5.000,00')).toBeOnTheScreen()
    expect(within(caixa).getByText('R$ 1.200,00')).toBeOnTheScreen()
    expect(within(caixa).getByText('R$ 300,00')).toBeOnTheScreen()

    const item = await screen.findByTestId('saida-0190d000-0000-7000-8000-000000000001')
    expect(within(item).getByText('Fretamento do ônibus')).toBeOnTheScreen()
    expect(within(item).getByText('Recurso enviado')).toBeOnTheScreen()
    expect(within(item).getByText('Em atraso')).toBeOnTheScreen()
    expect(within(item).getByText('Ana Diretora')).toBeOnTheScreen()
    expect(within(item).getByText(`${CATEGORIA_TRANSPORTE.nome} (${SETOR_FUTEBOL.nome})`)).toBeOnTheScreen()
    expect(within(item).getByText('Aprovado: R$ 300,00')).toBeOnTheScreen()
    expect(within(item).getByText('Enviado: R$ 300,00')).toBeOnTheScreen()
  })

  it('a falha só do caixa mostra o texto e a lista continua', async () => {
    const falha = { 'GET /api/v1/financeiro/caixa/': erroDaApi(500, 'ERRO_INTERNO', 'Falhou.') }
    await abrirSaidas(criarApi(falha))

    expect(await screen.findByText('Fretamento do ônibus')).toBeOnTheScreen()
    expect(await screen.findByText('Falhou.')).toBeOnTheScreen()
    expect(screen.queryByTestId('visao-do-caixa')).toBeNull()
  })

  it.each([
    ['envio', 'pendentes_envio'],
    ['prestacao', 'pendentes_prestacao'],
    ['atrasadas', 'atrasadas'],
  ])('a fila %s recomeça a lista com %s=true, e uma só fila vale por vez', async (fila, parametro) => {
    const falsa = criarApi()
    await abrirSaidas(falsa)
    await screen.findByText('Fretamento do ônibus')

    await fireEvent.press(screen.getByTestId(`saidas-fila-opcao-${fila}`))
    await waitFor(() => expect(pedidosDaLista(falsa).at(-1)?.parametros.get(parametro)).toBe('true'))
    const ultimo = pedidosDaLista(falsa).at(-1)!.parametros
    const filas = ['pendentes_envio', 'pendentes_prestacao', 'atrasadas'].filter((p) => ultimo.has(p))
    expect(filas).toEqual([parametro])
    expect(ultimo.get('limite')).toBe('20')
    expect(ultimo.has('antes')).toBe(false)
  })

  it('os filtros usam as listas de referências, contam sem a fila e limpam mantendo a fila', async () => {
    const falsa = criarApi()
    await abrirSaidas(falsa)
    await screen.findByText('Fretamento do ônibus')
    await fireEvent.press(screen.getByTestId('saidas-fila-opcao-envio'))

    await fireEvent.press(screen.getByTestId('saidas-filtros'))
    await fireEvent.press(await screen.findByTestId('saidas-situacao-EM_CONFERENCIA'))
    await fireEvent.press(await screen.findByTestId(`saidas-categoria-${CATEGORIA_TRANSPORTE.id}`))
    await fireEvent.press(screen.getByTestId(`saidas-setor-${SETOR_FUTEBOL.id}`))
    await fireEvent.press(screen.getByTestId(`saidas-solicitante-${PESSOA_BRUNO.id}`))
    await fireEvent.changeText(screen.getByTestId('saidas-filtro-de'), '01/11/2026')
    await fireEvent.changeText(screen.getByTestId('saidas-filtro-ate'), '30/11/2026')

    await waitFor(() => expect(pedidosDaLista(falsa).at(-1)?.parametros.get('ate')).toBe('2026-11-30'))
    const consulta = pedidosDaLista(falsa).at(-1)!.parametros
    expect(consulta.get('situacao')).toBe('EM_CONFERENCIA')
    expect(consulta.get('categoria_id')).toBe(CATEGORIA_TRANSPORTE.id)
    expect(consulta.get('setor_id')).toBe(SETOR_FUTEBOL.id)
    expect(consulta.get('solicitante_id')).toBe(PESSOA_BRUNO.id)
    expect(consulta.get('de')).toBe('2026-11-01')
    expect(consulta.get('pendentes_envio')).toBe('true')
    expect(screen.getByTestId('saidas-filtros')).toHaveTextContent('Filtros (6)')

    await fireEvent.press(screen.getByTestId('saidas-limpar-filtros'))
    await waitFor(() => expect(pedidosDaLista(falsa).at(-1)?.parametros.has('situacao')).toBe(false))
    expect(pedidosDaLista(falsa).at(-1)!.parametros.get('pendentes_envio')).toBe('true')
    expect(screen.getByTestId('saidas-filtros')).toHaveTextContent('Filtros')
  })

  it('pagina de 20 em 20 pelo cursor do último item, com puxar para atualizar', async () => {
    const primeira = saidaFalsa({ id: '0190d000-0000-7000-8000-000000000101', descricao: 'Primeira' })
    const segunda = saidaFalsa({ id: '0190d000-0000-7000-8000-000000000102', descricao: 'Segunda' })
    const falsa = criarApi({
      [SAIDAS]: (pedido) =>
        new URL(pedido.url).searchParams.get('antes')
          ? json(200, { itens: [segunda], tem_mais: false })
          : json(200, { itens: [primeira], tem_mais: true }),
    })
    await abrirSaidas(falsa)
    await screen.findByText('Primeira')

    await fireEvent.press(screen.getByTestId('saidas-carregar-mais'))
    expect(await screen.findByText('Segunda')).toBeOnTheScreen()
    expect(pedidosDaLista(falsa).at(-1)!.parametros.get('antes')).toBe(primeira.id)
    expect(pedidosDaLista(falsa).at(-1)!.parametros.get('limite')).toBe('20')
    expect(screen.queryByTestId('saidas-carregar-mais')).toBeNull()

    const antes = pedidosDaLista(falsa).length
    const caixas = falsa.pedidos.filter((p) => p.rota === 'GET /api/v1/financeiro/caixa/').length
    await act(async () => {
      screen.getByTestId('saidas-lista').props.refreshControl.props.onRefresh()
    })
    await waitFor(() => expect(pedidosDaLista(falsa).length).toBeGreaterThan(antes))
    const caixasDepois = falsa.pedidos.filter((p) => p.rota === 'GET /api/v1/financeiro/caixa/').length
    expect(caixasDepois).toBeGreaterThan(caixas)
  })

  it('lista vazia mostra o texto do catálogo', async () => {
    await abrirSaidas(criarApi({ [SAIDAS]: paginaDeSaidas([]) }))

    expect(await screen.findByText('Nenhuma saída encontrada.')).toBeOnTheScreen()
  })

  it('tocar num item abre o detalhe da saída', async () => {
    const falsa = criarApi({
      'GET /api/v1/financeiro/saidas/0190d000-0000-7000-8000-000000000001/': () =>
        json(404, { error: { code: 'NOT_FOUND', message: 'x', details: null } }),
      'GET /api/v1/financeiro/saidas/0190d000-0000-7000-8000-000000000001/historico/': () => json(200, []),
    })
    await abrirSaidas(falsa)

    await fireEvent.press(await screen.findByTestId('saida-0190d000-0000-7000-8000-000000000001'))
    expect(await screen.findByText(/^Não encontrado\. Volte/)).toBeOnTheScreen()
  })

  it('as filas são opções, e "Pedir gasto" é o botão principal', async () => {
    await abrirSaidas(
      criarApi({
        'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas', 'pedir_gasto'] }),
      }),
    )
    await screen.findByText('Fretamento do ônibus')

    const filas = within(screen.getByTestId('saidas-fila-opcoes')).getAllByRole('tab')
    expect(filas.map((fila) => fila.props.accessibilityLabel)).toEqual([
      'Todas',
      'Aguardando envio',
      'Prestações pendentes',
      'Em atraso',
    ])
    expect(screen.getByRole('tab', { name: 'Todas', selected: true })).toBeOnTheScreen()
    const fundo = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style).backgroundColor
    expect(fundo('saidas-pedir-gasto')).not.toBe(fundo('saidas-estornos'))
  })
})
