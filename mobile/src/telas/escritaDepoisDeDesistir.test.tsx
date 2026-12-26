// Uma escrita nunca sai sozinha: sem rede ela falha na hora, e quem fecha a tela enquanto a cotação sobe
// não tem o pedido enviado depois (ADR-025, sem fila de ações offline).
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { imagePickerEstado, limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiDeEventos,
  detalheDoEvento,
  ID_DO_EVENTO,
  ORCAMENTO,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import { FINS_DA_SESSAO, prepararFimDaSessao } from '@/test/fimDaSessao'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import {
  CATEGORIA_MATERIAL,
  cotacaoAceita,
  COTACOES,
  GASTOS,
  REFERENCIAS,
  referenciasDoGasto,
  rotasDoFormulario,
  SETOR_BASE,
} from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { definirRede } from '@/test/redeFalsa'
import { detalheDaSaidaFalso, rotasDoDetalheDaSaida, SAIDA_ID } from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@/test/redeFalsa').netInfoFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
jest.mock('@/eventos/relogio', () => ({ hojeDoAparelho: () => new Date(2026, 11, 12, 10, 0) }))
jest.mock('expo-image-picker', () => jest.requireActual('@/test/comprovantesFalsos').imagePickerFalso)
jest.mock('expo-document-picker', () => jest.requireActual('@/test/comprovantesFalsos').documentPickerFalso)
jest.mock(
  'expo-image-manipulator',
  () => jest.requireActual('@/test/comprovantesFalsos').imageManipulatorFalso,
)
jest.mock(
  'expo-file-system',
  () => jest.requireActual('@/test/comprovantesFalsos').sistemaDeArquivosComEnviosFalso,
)

const SEM_RESPOSTA =
  'O servidor não respondeu. Pode tentar de novo: se o envio já tiver sido gravado, ele não se repete.'
const FOTO = { uri: 'file:///tmp/orcamento.jpg', width: 1200, height: 900, fileName: 'orcamento.jpg' }
const COMPLEMENTOS = `POST /api/v1/financeiro/saidas/${SAIDA_ID}/complementos/`

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
  definirRede(true)
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Falsa = { pedidos: { rota: string }[] }

const contar = (falsa: Falsa, rota: string) => falsa.pedidos.filter((p) => p.rota === rota).length

// O renderRouter liga os temporizadores falsos: esperar é adiantá-los.
const esperar = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)))

/** A cotação fica no ar até o teste soltar. */
function cotacaoSegurada() {
  let soltar = () => {}
  const responder: Responder = () =>
    new Promise<Response>((resolver) => {
      soltar = () => resolver(json(201, cotacaoAceita()))
    })
  return { responder, soltar: () => act(async () => soltar()) }
}

async function abrirPedidoDeGasto(extras: Record<string, Responder> = {}) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas', 'pedir_gasto'] }),
      ...rotasDoFormulario(extras),
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/gasto/novo'))
  await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_MATERIAL.nome }))
  await fireEvent.changeText(screen.getByLabelText('Descrição geral'), 'Bolas de treino')
  await fireEvent.press(screen.getByRole('radio', { name: SETOR_BASE.nome }))
  await fireEvent.changeText(screen.getByLabelText('Descrição do item 1'), 'Bola oficial')
  await fireEvent.changeText(screen.getByLabelText('Valor do item 1 (R$)'), '150')
  await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
  await screen.findByText('Cotação escolhida: orcamento.jpg')
  return falsa
}

async function abrirOrcamento(extras: Record<string, Responder>) {
  const comCusto = detalheDoEvento({ envolve_custo: true, acoes: ['vincular_orcamento', 'cancelar'] })
  const falsa = apiDeEventos(['ver_eventos'], {
    ...rotasDoDetalheDoEvento(comCusto),
    [REFERENCIAS]: () => json(200, referenciasDoGasto()),
    ...extras,
  })
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
  await fireEvent.press(await screen.findByTestId('evento-acao-vincular_orcamento'))
  await fireEvent.press(await screen.findByRole('radio', { name: SETOR_BASE.nome }))
  await fireEvent.changeText(screen.getByLabelText('Descrição do item 1'), 'Arbitragem')
  await fireEvent.changeText(screen.getByLabelText('Valor do item 1 (R$)'), '400')
  await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
  await screen.findByText('Cotação escolhida: orcamento.jpg')
  return falsa
}

async function abrirComplemento(extras: Record<string, Responder>) {
  const falsa = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...rotasDoDetalheDaSaida(
        detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes: ['pedir_complemento'] }),
      ),
      ...rotasDoFormulario(extras),
    }),
  )
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/saida/${SAIDA_ID}`))
  await fireEvent.press(await screen.findByRole('button', { name: 'Pedir complemento' }))
  await fireEvent.changeText(await screen.findByLabelText('Descrição do item 1'), 'Pedágio extra')
  await fireEvent.changeText(screen.getByLabelText('Valor do item 1 (R$)'), '40')
  await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
  await screen.findByText('Cotação escolhida: orcamento.jpg')
  return falsa
}

describe('a rede cai entre a cotação e o pedido', () => {
  it('o pedido falha na hora e não sai sozinho quando a rede volta', async () => {
    let cairRede = () => {}
    const falsa = await abrirPedidoDeGasto({
      [COTACOES]: () => {
        cairRede()
        return json(201, cotacaoAceita())
      },
    })
    cairRede = () => {
      falsa.desligarRede()
      definirRede(false)
    }

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))

    expect(await screen.findByText(SEM_RESPOSTA)).toBeOnTheScreen()
    const tentativas = contar(falsa, GASTOS)
    expect(tentativas).toBe(1)

    falsa.ligarRede()
    await act(async () => definirRede(true))
    await esperar()

    expect(contar(falsa, GASTOS)).toBe(tentativas)
    expect(screen.getByTestId('pedir-gasto')).toBeOnTheScreen()
  })
})

describe('a tela sai enquanto a cotação sobe', () => {
  it('pedir gasto: o pedido não sai', async () => {
    const cotacao = cotacaoSegurada()
    const falsa = await abrirPedidoDeGasto({ [COTACOES]: cotacao.responder })
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar solicitação' }))
    await esperar()
    expect(contar(falsa, COTACOES)).toBe(1)

    await fireEvent.press(screen.getByTestId('gasto-voltar'))
    await cotacao.soltar()
    await esperar()

    expect(contar(falsa, GASTOS)).toBe(0)
  })

  it('orçamento do evento: o pedido não sai', async () => {
    const cotacao = cotacaoSegurada()
    const falsa = await abrirOrcamento({ [COTACOES]: cotacao.responder })
    await fireEvent.press(screen.getByTestId('evento-confirmar-vincular_orcamento'))
    await esperar()
    expect(contar(falsa, COTACOES)).toBe(1)

    await fireEvent.press(screen.getByTestId('evento-fechar-vincular_orcamento'))
    await cotacao.soltar()
    await esperar()

    expect(contar(falsa, ORCAMENTO)).toBe(0)
  })

  it('complemento da saída: o pedido não sai', async () => {
    const cotacao = cotacaoSegurada()
    const falsa = await abrirComplemento({ [COTACOES]: cotacao.responder })
    await fireEvent.press(screen.getByTestId('saida-confirmar-pedir_complemento'))
    await esperar()
    expect(contar(falsa, COTACOES)).toBe(1)

    await fireEvent.press(screen.getByTestId('saida-fechar-pedir_complemento'))
    await cotacao.soltar()
    await esperar()

    expect(contar(falsa, COMPLEMENTOS)).toBe(0)
  })
})

describe('quem sai enquanto a cotação sobe é avisado de que o pedido não foi', () => {
  const NAO_FOI = 'O pedido não foi enviado'

  it.each([
    ['pedir gasto', abrirPedidoDeGasto, 'gasto-enviar', 'gasto-voltar'],
    [
      'orçamento do evento',
      abrirOrcamento,
      'evento-confirmar-vincular_orcamento',
      'evento-fechar-vincular_orcamento',
    ],
    ['complemento', abrirComplemento, 'saida-confirmar-pedir_complemento', 'saida-fechar-pedir_complemento'],
  ])('%s', async (_nome, abrir, enviar, sair) => {
    const cotacao = cotacaoSegurada()
    await abrir({ [COTACOES]: cotacao.responder })
    await fireEvent.press(screen.getByTestId(enviar))
    await esperar()
    expect(screen.queryByText(NAO_FOI)).toBeNull()

    await fireEvent.press(screen.getByTestId(sair))

    expect(await screen.findByText(NAO_FOI)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Entendi' }))
    await cotacao.soltar()
    await esperar()
    expect(screen.queryByText(NAO_FOI)).toBeNull()
  })

  it('sem envio em curso, sair não avisa nada', async () => {
    await abrirPedidoDeGasto()
    await fireEvent.press(screen.getByTestId('gasto-voltar'))
    await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
    await esperar()

    expect(screen.queryByText(NAO_FOI)).toBeNull()
  })

  it.each(FINS_DA_SESSAO)('no fim da sessão por $fim, nada cobre a entrada', async ({ encerrar }) => {
    prepararFimDaSessao()
    const cotacao = cotacaoSegurada()
    const falsa = await abrirPedidoDeGasto({ [COTACOES]: cotacao.responder })
    await fireEvent.press(screen.getByTestId('gasto-enviar'))
    await esperar()

    await encerrar(falsa)
    await esperar()

    expect(screen.queryByText(NAO_FOI)).toBeNull()
  })
})
