import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { detalheDaCobranca, itemDeCobranca, paginaDeCobrancas } from '@/test/financeiroFalso'
import { MARCA_DO_CLUBE } from '@/test/marcaFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  ACOES_DO_FINANCEIRO,
  apiDoPainel,
  comAcoes,
  ID_DA_PROXIMA_COBRANCA,
  minhasCobrancas,
  PAINEL,
  painelBasico,
} from '@/test/painelFalso'
import { definirRede } from '@/test/redeFalsa'

let mockEscala = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockEscala }),
}))
jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const CLARO: Record<string, string> = MARCA_DO_CLUBE.temas.claro
const MINHAS = 'GET /api/v1/financeiro/minhas-cobrancas/'
const TRES = [
  itemDeCobranca({
    id: '0190e000-0000-7000-8000-000000000101',
    descricao: 'Mensalidade novembro',
    valor: '95.00',
    vencimento: '2026-11-10',
    situacao: 'ATRASADA',
  }),
  itemDeCobranca({
    id: '0190e000-0000-7000-8000-000000000102',
    descricao: 'Inscrição no torneio',
    valor: '40.00',
    vencimento: '2026-11-26',
    situacao: 'EM_VALIDACAO',
  }),
  itemDeCobranca({
    id: '0190e000-0000-7000-8000-000000000103',
    descricao: 'Mensalidade dezembro',
    valor: '95.00',
    vencimento: '2026-12-10',
    situacao: 'ABERTA',
  }),
]

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  mockEscala = 1
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Elemento = { props: { style?: unknown } }

function estilo(elemento: Elemento) {
  return StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
}

async function abrirMinhas(
  extras: Record<string, Responder> = {},
  painel: Parameters<typeof apiDoPainel>[0] = painelBasico(),
) {
  const api = apiDoPainel(painel, { [MINHAS]: paginaDeCobrancas(TRES), ...extras })
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
  await screen.findByRole('header', { name: 'Financeiro' })
  return api
}

const linha = async (indice: number) => within(await screen.findByTestId(`cobranca-${TRES[indice]!.id}`))
const DESTAQUE = 'proxima-cobranca'

describe('"Minhas" como no modelo aprovado (RF-164, RNF-21)', () => {
  it('as opções são pílulas, com "Minhas" na frente e "Saídas" em terceiro', async () => {
    await abrirMinhas({
      [ACOES_DO_FINANCEIRO]: comAcoes('ver_cobrancas', 'ver_entradas', 'ver_saidas', 'ver_lancamentos'),
    })
    await screen.findByRole('tab', { name: 'Saídas' })

    const opcoes = screen
      .getAllByRole('tab')
      .map((aba) => String(aba.props.testID ?? ''))
      .filter((id) => id.startsWith('financeiro-opcao-'))
    expect(opcoes).toEqual(
      ['minhas', 'gestao', 'saidas', 'entradas', 'lancamentos'].map((valor) => `financeiro-opcao-${valor}`),
    )
    expect(screen.getByRole('tab', { name: 'Minhas' })).toBeSelected()
    const pilula = () => estilo(screen.getByTestId('financeiro-opcao-minhas-pilula')).backgroundColor
    await waitFor(() => expect(pilula()).toBe(CLARO['--texto']))
  })

  it('o destaque traz a próxima cobrança, centrada, com o valor em 54 que encolhe sem quebrar', async () => {
    await abrirMinhas()
    const destaque = within(await screen.findByTestId(DESTAQUE))

    expect(destaque.getByText('Próxima cobrança · vence 31/12')).toBeOnTheScreen()
    expect(destaque.getByText('Mensalidade de dezembro')).toBeOnTheScreen()
    const valor = destaque.getByText('R$ 30,00')
    expect(estilo(valor)).toMatchObject({ fontSize: 54, textAlign: 'center' })
    expect(valor.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
    expect(estilo(screen.getByTestId(DESTAQUE))).toMatchObject({ paddingVertical: 26, paddingHorizontal: 20 })
  })

  it('"Pagar com Pix" abre a própria cobrança', async () => {
    const id = ID_DA_PROXIMA_COBRANCA
    await abrirMinhas({
      [`GET /api/v1/financeiro/cobrancas/${id}/`]: () => json(200, detalheDaCobranca({ id })),
      [`GET /api/v1/financeiro/cobrancas/${id}/historico/`]: () => json(200, []),
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Pagar com Pix' }))

    expect(screen).toHavePathname(`/cobranca/${id}`)
  })

  it('aproveita o painel já recebido, sem outro pedido', async () => {
    const api = await abrirMinhas()
    await screen.findByTestId(DESTAQUE)

    expect(api.pedidos.filter((pedido) => pedido.rota === PAINEL)).toHaveLength(1)
  })

  it('sem próxima ou sem o painel, não há destaque, e a lista segue', async () => {
    await abrirMinhas({}, painelBasico({ minhas_cobrancas: minhasCobrancas({ proxima: null }) }))
    await linha(0)
    expect(screen.queryByTestId(DESTAQUE)).toBeNull()
  })

  it('com o painel em falha, a lista segue sem o destaque', async () => {
    await abrirMinhas({}, erroDaApi(500, 'INTERNAL_ERROR'))
    await linha(0)
    expect(screen.queryByTestId(DESTAQUE)).toBeNull()
    expect(screen.queryByText('Pagar com Pix')).toBeNull()
  })

  it('agir numa cobrança renova a próxima do destaque', async () => {
    const id = ID_DA_PROXIMA_COBRANCA
    const api = await abrirMinhas({
      [`GET /api/v1/financeiro/cobrancas/${id}/`]: () =>
        json(200, detalheDaCobranca({ id, acoes: ['questionar'] })),
      [`GET /api/v1/financeiro/cobrancas/${id}/historico/`]: () => json(200, []),
      [`POST /api/v1/financeiro/cobrancas/${id}/questionar/`]: () => json(200, detalheDaCobranca({ id })),
    })
    await fireEvent.press(await screen.findByRole('button', { name: 'Pagar com Pix' }))
    await fireEvent.press(await screen.findByTestId('acao-cobranca-questionar'))
    const antes = api.pedidos.filter((pedido) => pedido.rota === PAINEL).length
    await fireEvent.changeText(await screen.findByLabelText('Justificativa'), 'Já paguei em dinheiro.')
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() =>
      expect(api.pedidos.filter((pedido) => pedido.rota === PAINEL).length).toBeGreaterThan(antes),
    )
  })

  it('a lista é um cartão só: a primeira e a última linha têm o raio, com divisória entre elas', async () => {
    await abrirMinhas()
    await linha(0)
    const [primeira, meio, ultima] = TRES.map((item) => estilo(screen.getByTestId(`linha-${item.id}`)))

    expect(primeira).toMatchObject({ borderTopLeftRadius: 22, borderTopWidth: 1, paddingHorizontal: 18 })
    expect(primeira!.borderBottomLeftRadius).toBeUndefined()
    expect(meio!.borderTopLeftRadius).toBeUndefined()
    expect(meio!.borderBottomLeftRadius).toBeUndefined()
    expect(ultima).toMatchObject({ borderBottomLeftRadius: 22, borderBottomWidth: 1 })
    expect(estilo(screen.getByTestId(`cobranca-${TRES[0]!.id}`)).borderTopWidth).toBeUndefined()
    expect(estilo(screen.getByTestId(`cobranca-${TRES[1]!.id}`)).borderTopWidth).toBe(1)
  })

  it('só a atrasada diz "venceu", e a situação que não é aberta mostra só a data', async () => {
    await abrirMinhas()

    expect((await linha(0)).getByText('· venceu 10/11')).toBeOnTheScreen()
    expect((await linha(1)).getByText('· 26/11')).toBeOnTheScreen()
    expect((await linha(2)).getByText('· vence 10/12')).toBeOnTheScreen()
    expect((await linha(0)).getByText('Mensalidade')).toBeOnTheScreen()
    expect(estilo((await linha(0)).getByText('R$ 95,00'))).toMatchObject({ fontSize: 16 })
  })

  describe('com as datas do pagamento', () => {
    const DATAS = { pagamento_registrado_em: '2026-11-27T15:00:00Z', data_pagamento: '2026-11-25' }
    const SEM_DATAS = { pagamento_registrado_em: null, data_pagamento: null }
    const numerada = (numero: number, situacao: string, datas: typeof DATAS | typeof SEM_DATAS) => ({
      ...itemDeCobranca({
        id: `0190e000-0000-7000-8000-00000000020${numero}`,
        vencimento: '2026-12-10',
        situacao,
      }),
      ...datas,
    })

    it.each([
      ['EM_VALIDACAO', DATAS, '· enviado 27/11', 'Vence em 10/12/2026, Enviado em 27/11/2026'],
      ['PAGA', DATAS, '· 25/11', 'Vence em 10/12/2026, Pago em 25/11/2026'],
      ['PAGA', SEM_DATAS, '· 10/12', 'Vence em 10/12/2026, Situação'],
      ['ESTORNADA', DATAS, '· 10/12', 'Vence em 10/12/2026, Situação'],
      ['ABERTA', SEM_DATAS, '· vence 10/12', 'Vence em 10/12/2026, Situação'],
      ['ATRASADA', SEM_DATAS, '· venceu 10/12', 'Venceu em 10/12/2026, Situação'],
    ] as const)('%s com %j mostra "%s"', async (situacao, datas, visivel, lido) => {
      const item = numerada(1, situacao, datas)
      await abrirMinhas({ [MINHAS]: paginaDeCobrancas([item]) })
      const linhaDoItem = await screen.findByTestId(`cobranca-${item.id}`)

      expect(within(linhaDoItem).getByText(visivel)).toBeOnTheScreen()
      expect(linhaDoItem.props.accessibilityLabel).toContain(lido)
    })
  })

  it('o leitor de tela ouve tudo num botão só, com a data completa', async () => {
    await abrirMinhas()
    const atrasada = await screen.findByTestId(`cobranca-${TRES[0]!.id}`)

    expect(atrasada.props.accessibilityLabel).toMatch(
      /^Mensalidade novembro, Mensalidade, R\$\s95,00, Venceu em 10\/11\/2026, .*Atrasada/,
    )
    expect(estilo(atrasada).minHeight).toBeGreaterThanOrEqual(44)
  })

  it.each([
    [1, 'row'],
    [1.3, 'row'],
    [2, 'column'],
  ])('com a letra a %s, o valor e o selo ficam em %s', async (escala, direcao) => {
    mockEscala = escala
    await abrirMinhas()
    await linha(0)

    expect(estilo(screen.getByTestId(`cobranca-${TRES[0]!.id}`)).flexDirection).toBe(direcao)
  })

  it('anuncia o carregamento e, vazia, diz que não há cobrança', async () => {
    let liberar: () => void = () => undefined
    await abrirMinhas({
      [MINHAS]: () =>
        new Promise((resolver) => (liberar = () => resolver(json(200, { itens: [], tem_mais: false })))),
    })
    expect(await screen.findByLabelText('Carregando')).toBeOnTheScreen()

    await act(async () => liberar())
    expect(await screen.findByText('Nenhuma cobrança encontrada.')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Carregando')).toBeNull()
  })

  it('sem rede e sem lista, diz que ela aparece quando a conexão voltar', async () => {
    await abrirMinhas({ [MINHAS]: () => new Promise(() => undefined) })
    await screen.findByLabelText('Carregando')
    await act(async () => definirRede(false))

    expect(await screen.findByText('A lista aparece quando a conexão voltar.')).toBeOnTheScreen()
    await act(async () => definirRede(true))
  })

  it('em falha, mostra o erro num cartão, e "Tentar de novo" recupera', async () => {
    const api = await abrirMinhas({ [MINHAS]: erroDaApi(500, 'INTERNAL_ERROR') })
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    api.rotas[MINHAS] = paginaDeCobrancas(TRES)
    await fireEvent.press(tentar)

    await linha(0)
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
  })

  it('os filtros abrem num cartão', async () => {
    await abrirMinhas()
    await fireEvent.press(await screen.findByRole('button', { name: 'Filtros' }))

    expect(estilo(screen.getByTestId('minhas-cobrancas-painel-de-filtros'))).toMatchObject({
      borderRadius: 22,
    })
  })
})
