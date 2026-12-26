// Sair de um formulário preenchido pede confirmação. Vazio, em envio ou já enviado, não; e o fim da sessão
// nunca fica preso nem deixa a pergunta por cima da entrada.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router, type Href } from 'expo-router'
import { DeviceEventEmitter } from 'react-native'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import { DETALHE_DO_COMUNICADO, detalheDoComunicado, ID_DO_COMUNICADO } from '@/test/comunicadosFalsos'
import { LISTA_DE_DOCUMENTOS, paginaDeDocumentos, REFERENCIAS_DA_COMUNICACAO } from '@/test/documentosFalsos'
import { recorrenciaFalsa } from '@/test/entradasERecorrenciasFalso'
import {
  ID_DO_EVENTO,
  REFERENCIAS_DO_EVENTO,
  referenciasDoEvento,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import { FINS_DA_SESSAO, prepararFimDaSessao } from '@/test/fimDaSessao'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  CHAVE_PIX_PADRAO,
  detalheDaCobranca,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { rotasDoFormulario } from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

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

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

const ID_DA_RECORRENCIA = '0190d000-0000-7000-8000-cc0000000001'
const ID_DA_COBRANCA = '0190e000-0000-7000-8000-000000000101'
const CRIAR = 'POST /api/v1/financeiro/cobrancas/'

const ROTAS: Record<string, Responder> = {
  ...rotasDoFormulario(),
  'GET /api/v1/financeiro/pessoas/': () => json(200, [PESSOA_BRUNO]),
  'GET /api/v1/financeiro/categorias/': () => json(200, [CATEGORIA_MENSALIDADE]),
  'GET /api/v1/financeiro/chaves-pix/': () => json(200, [CHAVE_PIX_PADRAO]),
  'GET /api/v1/financeiro/recorrencias/': () => json(200, [recorrenciaFalsa({ id: ID_DA_RECORRENCIA })]),
  [`GET /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/`]: () =>
    json(200, detalheDaCobranca({ id: ID_DA_COBRANCA, acoes: ['questionar'] })),
  [`GET /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/historico/`]: () => json(200, []),
  [REFERENCIAS_DO_EVENTO]: referenciasDoEvento(),
  ...rotasDoDetalheDoEvento(),
  [REFERENCIAS_DA_COMUNICACAO]: () => json(200, { categorias: [], tipos: [], reacoes: [] }),
  [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([]),
  [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado()),
  [CRIAR]: () => json(201, detalheDaCobranca()),
}

async function abrir(destino: string, extras: Record<string, Responder> = {}) {
  const api = apiFinanceiroFalsa(rotasBaseFinanceiro({ ...ROTAS, ...extras }))
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino as Href))
  return api
}

const pergunta = () => screen.queryByText('Descartar o que você preencheu?')
const responder = (nome: string) => fireEvent.press(screen.getByRole('button', { name: nome }))
const voltar = () => fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
const voltarDoAndroid = () => act(async () => void DeviceEventEmitter.emit('hardwareBackPress'))
const tocarNaAba = (nome: string) => fireEvent.press(screen.getByRole('tab', { name: nome }))
const em = (caminho: string) => waitFor(() => expect(screen).toHavePathname(caminho))
const digitar = async (rotulo: string, texto: string) =>
  fireEvent.changeText(await screen.findByLabelText(rotulo), texto)

const COMUNICADO = '/comunicado/novo'

describe.each([
  ['"Voltar" da tela', voltar],
  ['voltar do Android', voltarDoAndroid],
  ['toque na aba ativa', () => tocarNaAba('Início')],
])('%s', (_nome, sair) => {
  it('com o formulário preenchido, pergunta; continuar mantém o que foi digitado', async () => {
    await abrir(COMUNICADO)
    await digitar('Título', 'Reunião de janeiro')

    await sair()

    await waitFor(() => expect(pergunta()).toBeOnTheScreen())
    expect(screen).toHavePathname(COMUNICADO)
    await responder('Continuar preenchendo')
    expect(pergunta()).toBeNull()
    expect(screen.getByLabelText('Título')).toHaveDisplayValue('Reunião de janeiro')

    await sair()
    await waitFor(() => expect(pergunta()).toBeOnTheScreen())
    await responder('Descartar')
    await em('/')
    expect(pergunta()).toBeNull()
  })

  it('vazio, ou com o texto apagado, sai sem perguntar', async () => {
    await abrir(COMUNICADO)
    await digitar('Título', 'Reunião')
    await digitar('Título', '')

    await sair()

    await em('/')
    expect(pergunta()).toBeNull()
  })
})

it('trocar de aba não pergunta, e o formulário continua lá', async () => {
  await abrir(COMUNICADO)
  await digitar('Título', 'Reunião de janeiro')

  await tocarNaAba('Financeiro')
  await em('/financeiro')
  expect(pergunta()).toBeNull()

  await tocarNaAba('Início')
  await em(COMUNICADO)
  expect(screen.getByLabelText('Título')).toHaveDisplayValue('Reunião de janeiro')
})

it('o atalho que fecharia um formulário preenchido em outra aba também pergunta', async () => {
  await abrir('/financeiro')
  await act(async () => router.push('/cobranca/nova'))
  await digitar('Descrição', 'Camisa')
  await tocarNaAba('Início')

  await fireEvent.press(await screen.findByTestId('atalho-cobrancas'))

  await waitFor(() => expect(pergunta()).toBeOnTheScreen())
  await responder('Descartar')
  await em('/financeiro')
  expect(screen.queryByTestId('nova-cobranca', { includeHiddenElements: true })).toBeNull()
})

it('depois de enviado, o formulário limpo não pergunta; preenchido de novo, sim', async () => {
  await abrir('/cobranca/nova')
  const preencher = async () => {
    await fireEvent.press(await screen.findByRole('radio', { name: PESSOA_BRUNO.nome }))
    await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_MENSALIDADE.nome }))
    await digitar('Descrição', 'Camisa')
  }
  await preencher()
  await responder('Criar cobrança')
  await screen.findByText('Cobrança criada.')

  await digitar('Descrição', 'Outra')
  await voltar()
  await waitFor(() => expect(pergunta()).toBeOnTheScreen())
  await responder('Continuar preenchendo')

  await digitar('Descrição', '')
  await voltar()
  await em('/')
})

// Cada tela de formulário: o campo que se muda e se o valor de partida já vem preenchido.
describe.each([
  ['pedir gasto', '/gasto/novo', 'Descrição geral'],
  ['propor evento', '/evento/novo', 'Local'],
  ['editar evento', `/evento/${ID_DO_EVENTO}/editar`, 'Local'],
  ['publicar comunicado', '/comunicado/novo', 'Texto'],
  ['editar comunicado', `/comunicado/${ID_DO_COMUNICADO}/editar`, 'Texto'],
  ['enviar documento', '/documento/novo', 'Título'],
  ['registrar ata', '/documento/ata', 'Título'],
  ['nova cobrança', '/cobranca/nova', 'Valor (R$)'],
  ['cobrança em lote', '/cobranca/lote', 'Valor (R$)'],
  ['nova entrada', '/entrada/nova', 'Origem'],
  ['nova recorrência', '/recorrencia/nova', 'Descrição'],
  ['editar recorrência', `/recorrencia/${ID_DA_RECORRENCIA}/editar`, 'Descrição'],
  ['nova suspensão', '/suspensao/nova', 'Justificativa'],
])('%s', (_nome, destino, campo) => {
  it('só pergunta com algo mudado', async () => {
    await abrir(destino)
    const inicial = (await screen.findByLabelText(campo)).props.value as string
    await digitar(campo, 'Texto do teste')
    await voltar()
    await waitFor(() => expect(pergunta()).toBeOnTheScreen())
    await responder('Continuar preenchendo')

    await digitar(campo, inicial)
    await voltar()

    await em('/')
    expect(pergunta()).toBeNull()
  })
})

it('o formulário de ação aberto num detalhe também pergunta, no "Voltar" e no "Fechar"', async () => {
  await abrir(`/cobranca/${ID_DA_COBRANCA}`)
  await fireEvent.press(await screen.findByTestId('acao-cobranca-questionar'))
  await digitar('Justificativa', 'Já paguei em mãos')

  await voltar()
  await waitFor(() => expect(pergunta()).toBeOnTheScreen())
  await responder('Continuar preenchendo')

  await fireEvent.press(screen.getByTestId('acao-fechar-questionar'))
  await fireEvent.press(await screen.findByTestId('descarte-confirmar'))
  await voltar()
  await em('/')
})

describe.each(FINS_DA_SESSAO)('fim da sessão por $fim', ({ encerrar }) => {
  beforeEach(prepararFimDaSessao)

  it('com o formulário preenchido, a sessão acaba sem pergunta', async () => {
    const api = await abrir(COMUNICADO)
    await digitar('Título', 'Reunião de janeiro')

    await encerrar(api)

    await em('/entrar')
    expect(pergunta()).toBeNull()
  })

  it('com a pergunta aberta, ela some junto', async () => {
    const api = await abrir(COMUNICADO)
    await digitar('Título', 'Reunião de janeiro')
    await voltar()
    await waitFor(() => expect(pergunta()).toBeOnTheScreen())

    await encerrar(api)

    await em('/entrar')
    expect(pergunta()).toBeNull()
  })
})
