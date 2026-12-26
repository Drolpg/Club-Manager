import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { ScrollView, StyleSheet } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { entradaFalsa, rotasDoDetalheDaEntrada } from '@/test/entradasERecorrenciasFalso'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { detalheDaSaidaFalso, envioFalso, rotasDoDetalheDaSaida } from '@/test/saidasELancamentosFalso'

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

const ID = '0190e000-0000-7000-8000-000000000901'

type Elemento = { props: { style?: unknown } }
const estilo = (elemento: Elemento) =>
  StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>

function rotasDaCobranca(acoes: string[]): Record<string, Responder> {
  return {
    [`GET /api/v1/financeiro/cobrancas/${ID}/`]: () =>
      json(200, detalheDaCobranca({ id: ID, valor: '95.00', acoes })),
    [`GET /api/v1/financeiro/cobrancas/${ID}/historico/`]: () => json(200, []),
  }
}

const COBRANCA = {
  nome: 'cobranca',
  titulo: 'Mensalidade de dezembro',
  valor: 'R$ 95,00',
  acoes: ['registrar_pagamento', 'questionar', 'cancelar'],
  principal: 'Registrar pagamento',
  perigo: 'acao-cobranca-cancelar',
  campo: 'Justificativa',
  abre: 'Questionar',
  rotas: rotasDaCobranca,
}
const ENTRADA = {
  nome: 'entrada',
  titulo: 'Entrada',
  valor: 'R$ 1.500,00',
  acoes: ['validar', 'rejeitar'],
  principal: 'Validar entrada',
  perigo: 'acao-entrada-rejeitar',
  campo: 'Texto (opcional)',
  abre: 'Rejeitar entrada',
  rotas: (acoes: string[]) => rotasDoDetalheDaEntrada(entradaFalsa({ id: ID, acoes })),
}
const SAIDA = {
  nome: 'saida',
  titulo: 'Fretamento do ônibus',
  valor: 'R$ 300,00',
  acoes: ['liquidar', 'estornar'],
  principal: null,
  perigo: 'saida-acao-estornar',
  campo: 'Justificativa',
  abre: 'Estornar',
  rotas: (acoes: string[]) =>
    rotasDoDetalheDaSaida(detalheDaSaidaFalso({ id: ID, acoes, envios: [envioFalso()] })),
}
type Caso = typeof COBRANCA | typeof ENTRADA | typeof SAIDA

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  mockEscala = 1
})

afterEach(() => {
  jest.restoreAllMocks()
})

async function abrir(caso: Caso, acoes: string[] = [...caso.acoes], extras: Record<string, Responder> = {}) {
  const api = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...caso.rotas(acoes),
      'GET /api/v1/aprovacoes/motivos/': () => json(200, []),
      ...extras,
    }),
  )
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/${caso.nome}/${ID}` as never))
  return api
}

const barra = (caso: Caso) => `acoes-da-${caso.nome}`
const rolagem = (caso: Caso) => within(screen.getByTestId(`detalhe-da-${caso.nome}`))

describe.each([COBRANCA, ENTRADA, SAIDA])('detalhe de $nome como a Solicitação (RF-164, RNF-21)', (caso) => {
  it('volta por um link, e o destaque traz a situação, o título e o valor em 40', async () => {
    await abrir(caso)
    const cabecalho = within(await screen.findByTestId(`cabecalho-da-${caso.nome}`))

    const voltar = screen.getByRole('button', { name: 'Voltar' })
    expect(within(voltar).getByText('‹ Voltar')).toBeOnTheScreen()
    expect(cabecalho.getByLabelText(/^Situação: /)).toBeOnTheScreen()
    expect(estilo(cabecalho.getByRole('header', { name: caso.titulo })).fontSize).toBe(19)
    const valor = cabecalho.getByText(caso.valor)
    expect(estilo(valor).fontSize).toBe(40)
    expect(valor.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
  })

  it('a barra fica presa embaixo, só com as ações da API', async () => {
    await abrir(caso)
    const acoes = within(await screen.findByTestId(barra(caso)))

    expect(rolagem(caso).queryByTestId(barra(caso))).toBeNull()
    expect(acoes.getAllByRole('button')).toHaveLength(caso.acoes.length)
    expect(estilo(screen.getByTestId(caso.perigo))).toMatchObject({
      borderWidth: 1,
      backgroundColor: 'transparent',
    })
    if (caso.principal) {
      const linha = acoes.getAllByTestId('linha-de-acoes')[0]!
      expect(within(linha).getAllByRole('button')).toHaveLength(1)
      expect(within(linha).getByRole('button', { name: caso.principal })).toBeOnTheScreen()
    }
  })

  it('sem ação na API, não há barra', async () => {
    await abrir(caso, [])
    await screen.findByTestId(`detalhe-da-${caso.nome}`)
    expect(screen.queryByTestId(barra(caso))).toBeNull()
  })

  it('o formulário abre logo depois do destaque, rola até ele, e a barra desce', async () => {
    const rolar = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined)
    await abrir(caso)
    await fireEvent.press(await screen.findByRole('button', { name: caso.abre }))

    const campo = await screen.findByLabelText(caso.campo)
    expect(rolagem(caso).getByTestId(barra(caso))).toBeOnTheScreen()
    await fireEvent(campo, 'layout', { nativeEvent: { layout: { x: 0, y: 200, width: 328, height: 300 } } })
    expect(rolar).toHaveBeenCalledWith({ y: 200, animated: true })

    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    expect(rolagem(caso).queryByTestId(barra(caso))).toBeNull()
  })

  it.each([
    [1.3, true],
    [2, false],
  ])('com a letra a %s, a barra presa é %s', async (escala, presa) => {
    mockEscala = escala
    await abrir(caso)
    await screen.findByTestId(barra(caso))

    expect(rolagem(caso).queryByTestId(barra(caso)) === null).toBe(presa)
    const linha = screen.getAllByTestId('linha-de-acoes')[0]!
    expect(estilo(linha).flexDirection).toBe(presa ? 'row' : 'column')
  })

  it('anuncia o carregamento e, em falha, "Tentar de novo" recupera', async () => {
    const [rota] = Object.keys(caso.rotas([]))
    let falhar: () => void = () => undefined
    const api = await abrir(caso, undefined, {
      [rota!]: () =>
        new Promise((resolver) => {
          falhar = () => resolver(erroDaApi(500, 'INTERNAL_ERROR')() as Response)
        }),
    })
    expect(await screen.findByLabelText('Carregando')).toBeOnTheScreen()
    await act(async () => falhar())
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
    api.rotas[rota!] = caso.rotas([])[rota!]!
    await fireEvent.press(tentar)

    expect(await screen.findByTestId(`cabecalho-da-${caso.nome}`)).toBeOnTheScreen()
  })
})

it('o comprovante é uma linha com o nome do arquivo e "Abrir" (RF-165)', async () => {
  await abrir(SAIDA)
  const envios = within(await screen.findByTestId('envios-da-saida'))

  expect(envios.getByText('ted.pdf')).toBeOnTheScreen()
  const botao = envios.getByRole('button', { name: 'Abrir comprovante do envio (ted.pdf)' })
  expect(within(botao).getByText('Abrir')).toBeOnTheScreen()
})
