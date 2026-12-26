// Todo campo de data do app tem máscara, teclado numérico e calendário, com os dias que a API recusaria
// desativados. Quem decide continua sendo a API (RNF-16, RNF-21).
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { rotasDeEntradas } from '@/test/entradasERecorrenciasFalso'
import {
  apiDeEventos,
  detalheDoEvento,
  ID_DO_EVENTO,
  LISTA_DE_EVENTOS,
  paginaDeEventos,
  REFERENCIAS_DO_EVENTO,
  referenciasDoEvento,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import {
  apiFinanceiroFalsa,
  detalheDaCobranca,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { abrirRelatorios, apiDosRelatorios, escolher, naFila, PEDIR } from '@/test/relatoriosFalsos'
import { fixarHoje } from '@/test/relogio'
import {
  detalheDaSaidaFalso,
  rotasDeSaidas,
  rotasDoDetalheDaSaida,
  SAIDA_ID,
} from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)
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

const COBRANCA = '0190e000-0000-7000-8000-000000000101'

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  fixarHoje(2026, 12, 26)
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

async function irPara(destino: string) {
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino as Href))
}

async function noFinanceiro(destino: string, rotas: Record<string, Responder> = {}) {
  const api = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...rotasDeEntradas([]),
      'GET /api/v1/financeiro/pessoas/': () => json(200, [PESSOA_BRUNO]),
      [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
      ...rotas,
    }),
  )
  await abrirApp(api)
  await irPara(destino)
  return api
}

async function abrirAcaoDaCobranca(acao: string, rotulo: string) {
  await noFinanceiro(`/cobranca/${COBRANCA}`, {
    [`GET /api/v1/financeiro/cobrancas/${COBRANCA}/`]: () =>
      json(200, detalheDaCobranca({ id: COBRANCA, acoes: [acao] })),
    [`GET /api/v1/financeiro/cobrancas/${COBRANCA}/historico/`]: () => json(200, []),
    'GET /api/v1/financeiro/motivos/': () => json(200, []),
  })
  await fireEvent.press(await screen.findByRole('button', { name: rotulo }))
}

async function abrirDevolucao() {
  await noFinanceiro(
    `/saida/${SAIDA_ID}`,
    rotasDoDetalheDaSaida(detalheDaSaidaFalso({ situacao: 'EM_CONFERENCIA', acoes: ['devolver_sobra'] })),
  )
  await fireEvent.press(await screen.findByRole('button', { name: 'Devolver sobra' }))
}

async function abrirRealizacao() {
  const evento = detalheDoEvento({ acoes: ['confirmar_realizacao'] })
  await abrirApp(apiDeEventos(['ver_eventos'], rotasDoDetalheDoEvento(evento)))
  await irPara(`/evento/${ID_DO_EVENTO}`)
  await fireEvent.press(await screen.findByTestId('evento-acao-confirmar_realizacao'))
}

const abrirCalendario = async (campo: string) =>
  fireEvent.press(await screen.findByTestId(`${campo}-calendario`))
const botao = (nome: string | RegExp) => screen.getByRole('button', { name: nome })
const dia = (numero: number) => botao(new RegExp(`, ${numero} de dezembro de 2026`))

const ONTEM = 25
const AMANHA = 27

interface Campo {
  campo: string
  rotulo: string
  abrir: () => Promise<unknown>
  recusados: 'futuro' | 'passado' | 'nenhum'
  opcional?: boolean
}

const CAMPOS: Campo[] = [
  {
    campo: 'nova-entrada-data',
    rotulo: 'Data',
    abrir: () => noFinanceiro('/entrada/nova'),
    recusados: 'futuro',
  },
  {
    campo: 'pagamento-data',
    rotulo: 'Data do pagamento',
    abrir: () => abrirAcaoDaCobranca('registrar_pagamento', 'Registrar pagamento'),
    recusados: 'futuro',
  },
  {
    campo: 'parcela-vencimento-1',
    rotulo: 'Vencimento da parcela 1',
    abrir: () => abrirAcaoDaCobranca('renegociar', 'Renegociar'),
    recusados: 'passado',
  },
  {
    campo: 'nova-cobranca-vencimento',
    rotulo: 'Vencimento',
    abrir: () => noFinanceiro('/cobranca/nova'),
    recusados: 'passado',
  },
  {
    campo: 'lote-vencimento',
    rotulo: 'Vencimento',
    abrir: () => noFinanceiro('/cobranca/lote'),
    recusados: 'passado',
  },
  {
    campo: 'recorrencia-a-partir-de',
    rotulo: 'A partir de (opcional)',
    abrir: () => noFinanceiro('/recorrencia/nova'),
    recusados: 'nenhum',
    opcional: true,
  },
  {
    campo: 'suspensao-inicio',
    rotulo: 'Início',
    abrir: () => noFinanceiro('/suspensao/nova'),
    recusados: 'nenhum',
  },
  {
    campo: 'suspensao-fim',
    rotulo: 'Fim (opcional)',
    abrir: () => noFinanceiro('/suspensao/nova'),
    recusados: 'nenhum',
    opcional: true,
  },
  {
    campo: 'saida-devolucao-data',
    rotulo: 'Data (opcional)',
    abrir: abrirDevolucao,
    recusados: 'futuro',
    opcional: true,
  },
  {
    campo: 'evento-campo-data',
    rotulo: 'Data',
    abrir: () => noFinanceiro('/evento/novo'),
    recusados: 'passado',
  },
  {
    campo: 'evento-campo-data-realizacao',
    rotulo: 'Data em que aconteceu (opcional)',
    abrir: abrirRealizacao,
    recusados: 'futuro',
    opcional: true,
  },
  {
    campo: 'ata-data',
    rotulo: 'Data da reunião',
    abrir: () => noFinanceiro('/documento/ata'),
    recusados: 'futuro',
  },
]

describe.each(CAMPOS)('$campo', ({ campo, rotulo, abrir, recusados, opcional = false }) => {
  it('tem máscara, teclado numérico, calendário e o limite da API', async () => {
    await abrir()
    const entrada = await screen.findByTestId(campo)
    expect(entrada.props).toMatchObject({
      accessibilityLabel: rotulo,
      keyboardType: 'number-pad',
      placeholder: 'dd/mm/aaaa',
    })
    await fireEvent.changeText(entrada, '')
    await abrirCalendario(campo)
    expect(dia(26)).not.toBeDisabled()
    expect(dia(AMANHA).props.accessibilityState.disabled).toBe(recusados === 'futuro')
    expect(dia(ONTEM).props.accessibilityState.disabled).toBe(recusados === 'passado')

    await fireEvent.press(dia(26))
    expect(screen.getByTestId(campo).props.value).toBe('26/12/2026')
    await abrirCalendario(campo)
    expect(screen.queryByRole('button', { name: 'Limpar' }) !== null).toBe(opcional)
  })
})

it('a hora do evento tem a máscara dela', async () => {
  await noFinanceiro('/evento/novo')
  await fireEvent.changeText(await screen.findByLabelText('Hora'), '1930')
  expect(screen.getByLabelText('Hora').props).toMatchObject({ value: '19:30', placeholder: 'hh:mm' })
})

describe('escolher no calendário conta como preenchido', () => {
  it('"Voltar" pergunta antes de descartar', async () => {
    await noFinanceiro('/suspensao/nova')
    await abrirCalendario('suspensao-inicio')
    await fireEvent.press(dia(26))
    await fireEvent.press(screen.getByTestId('nova-suspensao-voltar'))
    expect(await screen.findByTestId('descarte-confirmar')).toBeOnTheScreen()
  })

  it('abrir e fechar o calendário sem escolher não conta', async () => {
    await noFinanceiro('/suspensao/nova')
    await abrirCalendario('suspensao-inicio')
    await fireEvent.press(botao('Fechar'))
    await fireEvent.press(screen.getByTestId('nova-suspensao-voltar'))
    await waitFor(() => expect(screen.queryByTestId('nova-suspensao')).toBeNull())
    expect(screen.queryByTestId('descarte-confirmar')).toBeNull()
  })
})

const INVERTIDO = 'O fim do período vem antes do início.'

describe('período', () => {
  it('na suspensão, avisa na hora o fim antes do início e tira o aviso ao corrigir', async () => {
    await noFinanceiro('/suspensao/nova')
    await fireEvent.changeText(await screen.findByTestId('suspensao-inicio'), '10/12/2026')
    await fireEvent.changeText(screen.getByTestId('suspensao-fim'), '09/12/2026')
    expect(screen.getByRole('alert')).toHaveTextContent(INVERTIDO)
    await fireEvent.changeText(screen.getByTestId('suspensao-fim'), '10/12/2026')
    expect(screen.queryByText(INVERTIDO)).toBeNull()
  })

  it.each([
    ['Entradas', 'entradas', 'ver_entradas'],
    ['Gestão', 'cobrancas', 'ver_cobrancas'],
    ['Saídas', 'saidas', 'ver_saidas'],
    ['Lançamentos', 'lancamentos', 'ver_lancamentos'],
  ])('nos filtros de %s, avisa, limpa e só pede a data inteira', async (aba, prefixo, acao) => {
    const api = apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...rotasDeEntradas(),
        ...rotasDeSaidas(),
        'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: [acao] }),
        'GET /api/v1/financeiro/pessoas/': () => json(200, []),
        'GET /api/v1/financeiro/cobrancas/': () => json(200, { itens: [], tem_mais: false }),
        'GET /api/v1/financeiro/lancamentos/': () => json(200, { itens: [], tem_mais: false }),
      }),
    )
    await abrirApp(api)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: aba }))
    await fireEvent.press(await screen.findByTestId(`${prefixo}-filtros`))
    const lista = `GET /api/v1/financeiro/${prefixo}/`
    const datas = (qual: string) =>
      api.pedidos.filter((pedido) => pedido.rota === lista).map((pedido) => pedido.parametros.get(qual))

    await fireEvent.changeText(screen.getByTestId(`${prefixo}-filtro-de`), '2')
    await fireEvent.changeText(screen.getByTestId(`${prefixo}-filtro-de`), '26')
    await abrirCalendario(`${prefixo}-filtro-de`)
    await fireEvent.press(dia(AMANHA))
    await waitFor(() => expect(datas('de').at(-1)).toBe('2026-12-27'))
    expect(new Set(datas('de'))).toEqual(new Set([null, '2026-12-27']))

    await fireEvent.changeText(screen.getByTestId(`${prefixo}-filtro-ate`), '01/12/2026')
    expect(screen.getByText(INVERTIDO)).toBeOnTheScreen()

    await abrirCalendario(`${prefixo}-filtro-ate`)
    await fireEvent.press(botao('Limpar'))
    expect(screen.queryByText(INVERTIDO)).toBeNull()
    expect(screen.getByTestId(`${prefixo}-filtro-ate`).props.value).toBe('')
  })

  it('nos filtros de eventos também', async () => {
    await abrirApp(apiDeEventos(['ver_eventos'], { [LISTA_DE_EVENTOS]: paginaDeEventos([]) }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Eventos' }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Todos os eventos' }))
    await fireEvent.press(await screen.findByTestId('eventos-filtros'))
    await fireEvent.changeText(screen.getByTestId('eventos-filtro-de'), '27/12/2026')
    await fireEvent.changeText(screen.getByTestId('eventos-filtro-ate'), '26/12/2026')
    expect(screen.getByText(INVERTIDO)).toBeOnTheScreen()
  })
})

describe('relatórios', () => {
  const enviados = (api: ReturnType<typeof apiDosRelatorios>) =>
    api.pedidos.filter((pedido) => pedido.rota === PEDIR).map((pedido) => pedido.corpo)

  it('o mês sai do quadro de meses, sem os futuros, e vai no formato de sempre', async () => {
    const api = apiDosRelatorios({ [PEDIR]: () => json(202, naFila(1)) })
    await abrirRelatorios(api)
    await screen.findByRole('radio', { name: 'Extrato' })
    expect(screen.getByLabelText('Mês').props.placeholder).toBe('mm/aaaa')

    await abrirCalendario('relatorio-mes')
    await fireEvent.press(botao('Próximo ano'))
    expect(botao('janeiro de 2027')).toBeDisabled()
    await fireEvent.press(botao('Ano anterior'))
    await fireEvent.press(botao('novembro de 2026'))
    expect(screen.getByLabelText('Mês').props.value).toBe('11/2026')

    await fireEvent.press(botao('Pedir'))
    await waitFor(() => expect(enviados(api)).toHaveLength(1))
    expect(enviados(api)).toEqual([{ tipo: 'EXTRATO', formato: 'PDF', parametros: { mes: '2026-11' } }])
  })

  it('"De" não começa depois de hoje; "Até" pode; o contrário é avisado', async () => {
    await abrirRelatorios(apiDosRelatorios())
    await screen.findByRole('radio', { name: 'Extrato' })
    await abrirCalendario('relatorio-de')
    expect(dia(AMANHA)).toBeDisabled()
    await fireEvent.press(dia(26))
    await abrirCalendario('relatorio-ate')
    expect(dia(AMANHA)).not.toBeDisabled()
    await fireEvent.press(dia(ONTEM))
    expect(screen.getByText(INVERTIDO)).toBeOnTheScreen()
  })

  it('de mês a mês, o fim pode ser futuro e não pode vir antes do começo', async () => {
    await abrirRelatorios(apiDosRelatorios())
    await escolher('Fluxo de caixa')
    await fireEvent.changeText(screen.getByLabelText('Do mês'), '122026')
    await abrirCalendario('relatorio-ate')
    await fireEvent.press(botao('Próximo ano'))
    expect(botao('janeiro de 2027')).not.toBeDisabled()
    await fireEvent.press(botao('Fechar'))
    await fireEvent.changeText(screen.getByLabelText('Até o mês'), '112026')
    expect(screen.getByText(INVERTIDO)).toBeOnTheScreen()
    expect(within(screen.getByTestId('relatorio-ate').parent!.parent!).getByText(INVERTIDO)).toBeOnTheScreen()
  })
})
