// Dois toques no mesmo botão antes de a tela se redesenhar mandam um pedido só: o que cria ou move dinheiro,
// ou decide uma solicitação, não se repete por um dedo nervoso.
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import {
  abrirDetalhe,
  apiDoDetalhe,
  comando,
  CONTEUDO_DO_GASTO,
  MOTIVOS,
  versao,
} from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos, imagePickerEstado } from '@/test/comprovantesFalsos'
import {
  CATEGORIA_PATROCINIO,
  entradaFalsa,
  recorrenciaFalsa,
  rotasDeEntradas,
  rotasDoDetalheDaEntrada,
} from '@/test/entradasERecorrenciasFalso'
import { apiDeEventos, detalheDoEvento, ID_DO_EVENTO, rotasDoDetalheDoEvento } from '@/test/eventosFalsos'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  CATEGORIA_UNIFORME,
  CHAVE_PIX_PADRAO,
  detalheDaCobranca,
  itemDeCobranca,
  PESSOA_ANA,
  PESSOA_BRUNO,
  PESSOA_CARLA,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import {
  CATEGORIA_MATERIAL,
  COTACOES,
  GASTOS,
  REFERENCIAS,
  referenciasDoGasto,
  rotasDoFormulario,
  SETOR_BASE,
} from '@/test/formularioDoGastoFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { detalheDaSaidaFalso, rotasDoDetalheDaSaida, SAIDA_ID } from '@/test/saidasELancamentosFalso'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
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

const FOTO = { uri: 'file:///tmp/orcamento.jpg', width: 1200, height: 900, fileName: 'orcamento.jpg' }
const ID_DA_COBRANCA = '0190e000-0000-7000-8000-000000000101'
const ID_DA_ENTRADA = '0190f000-0000-7000-8000-000000000201'
const MOTIVO = { id: '0190a100-0000-7000-8000-000000000001', texto: 'Motivo do teste' }
const SAIDA = `/api/v1/financeiro/saidas/${SAIDA_ID}`

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
  imagePickerEstado.resultadoCamera = { canceled: false, assets: [FOTO] }
})

afterEach(() => {
  jest.restoreAllMocks()
})

type Falsa = { pedidos: { rota: string }[] }
type Aberto = { falsa: Falsa; botao: () => ReturnType<typeof screen.getByTestId> }

const contar = (falsa: Falsa, rota: string) => falsa.pedidos.filter((p) => p.rota === rota).length

// O renderRouter liga os temporizadores falsos: esperar é adiantá-los.
const esperar = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)))

/** Os dois toques saem antes de qualquer redesenho: o mesmo manipulador, chamado duas vezes seguidas. */
async function doisToques(alvo: ReturnType<typeof screen.getByTestId>) {
  expect(alvo).toBeEnabled()
  // O Pressable expõe no teste a configuração do toque, com o `onPress` que o dedo chamaria.
  const responde = alvo.props.onStartShouldSetResponder as {
    testOnly_pressabilityConfig: () => { onPress: () => void }
  }
  const tocar = responde.testOnly_pressabilityConfig().onPress
  await act(async () => {
    tocar()
    tocar()
  })
  await esperar()
}

const escrever = (rotulo: string, texto: string) =>
  fireEvent.changeText(screen.getByLabelText(rotulo), texto)

async function abrirEm(rotas: Record<string, Responder>, destino: string) {
  const falsa = apiFinanceiroFalsa(rotasBaseFinanceiro(rotas))
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino as never))
  return falsa
}

const rotasDeCobranca = {
  'GET /api/v1/financeiro/acoes/': () =>
    json(200, { acoes: ['ver_cobrancas', 'criar_cobranca', 'criar_cobrancas_em_lote'] }),
  'GET /api/v1/financeiro/categorias/': () => json(200, [CATEGORIA_MENSALIDADE, CATEGORIA_UNIFORME]),
  'GET /api/v1/financeiro/chaves-pix/': () => json(200, [CHAVE_PIX_PADRAO]),
  'GET /api/v1/financeiro/pessoas/': () => json(200, [PESSOA_ANA, PESSOA_BRUNO, PESSOA_CARLA]),
}

async function preencherCobranca() {
  await escrever('Descrição', 'Camisa de jogo')
  await escrever('Valor (R$)', '189,90')
  await escrever('Vencimento', '25/01/2027')
}

async function cobrancaAvulsa(criar: Responder): Promise<Aberto> {
  const falsa = await abrirEm(
    { ...rotasDeCobranca, 'POST /api/v1/financeiro/cobrancas/': criar },
    '/cobranca/nova',
  )
  await fireEvent.press(await screen.findByText('Bruno Tesoureiro'))
  await fireEvent.press(await screen.findByText('Uniforme'))
  await preencherCobranca()
  return { falsa, botao: () => screen.getByRole('button', { name: 'Criar cobrança' }) }
}

async function cobrancaEmLote(): Promise<Aberto> {
  const falsa = await abrirEm(
    {
      ...rotasDeCobranca,
      'POST /api/v1/financeiro/cobrancas/lote/': () => json(201, [detalheDaCobranca()]),
    },
    '/cobranca/lote',
  )
  await fireEvent.press(await screen.findByTestId(`devedor-${PESSOA_BRUNO.id}`))
  await fireEvent.press(await screen.findByText('Mensalidade'))
  await preencherCobranca()
  await fireEvent.press(screen.getByTestId('lote-enviar'))
  return { falsa, botao: () => screen.getByTestId('lote-confirmar') }
}

async function entradaNova(): Promise<Aberto> {
  const falsa = await abrirEm(
    {
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_entradas', 'registrar_entrada'] }),
      ...rotasDeEntradas([]),
      'POST /api/v1/financeiro/entradas/': () => json(201, entradaFalsa()),
    },
    '/entrada/nova',
  )
  await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_PATROCINIO.nome }))
  await escrever('Valor (R$)', '1.500,50')
  await escrever('Data', '05/12/2026')
  await escrever('Origem', 'Patrocínio da padaria')
  await escrever('Evidência em texto', 'Contrato assinado.')
  return { falsa, botao: () => screen.getByRole('button', { name: 'Registrar entrada' }) }
}

async function pedidoDeGasto(): Promise<Aberto> {
  const falsa = await abrirEm(
    {
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_saidas', 'pedir_gasto'] }),
      ...rotasDoFormulario(),
    },
    '/gasto/novo',
  )
  await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_MATERIAL.nome }))
  await escrever('Descrição geral', 'Bolas de treino')
  await fireEvent.press(screen.getByRole('radio', { name: SETOR_BASE.nome }))
  await escrever('Descrição do item 1', 'Bola oficial')
  await escrever('Valor do item 1 (R$)', '150')
  await fireEvent.press(screen.getByRole('button', { name: 'Tirar foto' }))
  await screen.findByText('Cotação escolhida: orcamento.jpg')
  return { falsa, botao: () => screen.getByRole('button', { name: 'Enviar solicitação' }) }
}

async function pagamentoDaCobranca(): Promise<Aberto> {
  const item = itemDeCobranca({ id: ID_DA_COBRANCA })
  const falsa = await abrirEm(
    {
      'GET /api/v1/financeiro/minhas-cobrancas/': () => json(200, { itens: [item], tem_mais: false }),
      [`GET /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/`]: () =>
        json(200, detalheDaCobranca({ id: ID_DA_COBRANCA })),
      [`GET /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/historico/`]: () => json(200, []),
      'GET /api/v1/financeiro/pessoas/': () => json(200, [PESSOA_BRUNO, PESSOA_CARLA]),
      [`POST /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/pagamentos/`]: () => json(201, {}),
    },
    `/cobranca/${ID_DA_COBRANCA}`,
  )
  await fireEvent.press(await screen.findByRole('button', { name: 'Registrar pagamento' }))
  await fireEvent.press(await screen.findByRole('radio', { name: 'Em mão' }))
  await fireEvent.press(await screen.findByRole('radio', { name: 'Bruno Tesoureiro' }))
  await escrever('Data do pagamento', '08/12/2026')
  return { falsa, botao: () => screen.getByTestId('pagamento-confirmar') }
}

async function naSaida(situacao: string, acao: string, extras: Record<string, Responder>) {
  const falsa = await abrirEm(
    {
      ...rotasDoDetalheDaSaida(detalheDaSaidaFalso({ situacao: situacao as never, acoes: [acao] })),
      ...extras,
    },
    `/saida/${SAIDA_ID}`,
  )
  await fireEvent.press(await screen.findByTestId(`saida-acao-${acao}`))
  return falsa
}

async function envioDoRecurso(): Promise<Aberto> {
  const falsa = await naSaida('AGUARDANDO_ENVIO', 'enviar_recurso', {
    [`POST ${SAIDA}/envios/`]: () => json(201, detalheDaSaidaFalso()),
  })
  await fireEvent.changeText(await screen.findByLabelText('Valor enviado (R$)'), '300')
  return { falsa, botao: () => screen.getByRole('button', { name: 'Confirmar' }) }
}

async function prestacaoDeContas(): Promise<Aberto> {
  const falsa = await naSaida('RECURSO_ENVIADO', 'prestar_contas', {
    [`POST ${SAIDA}/prestacoes/`]: () => json(201, detalheDaSaidaFalso()),
  })
  await fireEvent.changeText(await screen.findByLabelText('Total gasto (R$)'), '250')
  await escrever('Descrição ou justificativa', 'Nota do fretamento')
  return { falsa, botao: () => screen.getByRole('button', { name: 'Confirmar' }) }
}

async function devolucaoDaSobra(): Promise<Aberto> {
  const falsa = await naSaida('EM_CONFERENCIA', 'devolver_sobra', {
    [`POST ${SAIDA}/devolucoes/`]: () => json(201, {}),
  })
  await fireEvent.changeText(await screen.findByLabelText('Valor devolvido (R$)'), '50')
  await escrever('Evidência em texto', 'Pix de volta ao clube.')
  return { falsa, botao: () => screen.getByRole('button', { name: 'Confirmar' }) }
}

async function complemento(): Promise<Aberto> {
  const falsa = await naSaida('EM_CONFERENCIA', 'pedir_complemento', {
    [REFERENCIAS]: () => json(200, referenciasDoGasto()),
    [`POST ${SAIDA}/complementos/`]: () => json(201, {}),
  })
  await fireEvent.changeText(await screen.findByLabelText('Descrição do item 1'), 'Pedágio extra')
  await escrever('Valor do item 1 (R$)', '40')
  return { falsa, botao: () => screen.getByTestId('saida-confirmar-pedir_complemento') }
}

async function liquidacao(): Promise<Aberto> {
  const falsa = await naSaida('EM_CONFERENCIA', 'liquidar', {
    [`POST ${SAIDA}/liquidar/`]: () => json(200, detalheDaSaidaFalso()),
  })
  return { falsa, botao: () => screen.getByTestId('saida-confirmar-liquidar') }
}

async function devolverPrestacao(): Promise<Aberto> {
  const falsa = await naSaida('EM_CONFERENCIA', 'devolver_prestacao', {
    [MOTIVOS]: () => json(200, [MOTIVO]),
    [`POST ${SAIDA}/devolver-prestacao/`]: () => json(200, detalheDaSaidaFalso()),
  })
  await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
  return { falsa, botao: () => screen.getByTestId('saida-confirmar-devolver_prestacao') }
}

async function recorrenciaNova(): Promise<Aberto> {
  const falsa = await abrirEm(
    {
      'GET /api/v1/financeiro/pessoas/': () => json(200, [PESSOA_BRUNO, PESSOA_CARLA]),
      'GET /api/v1/financeiro/categorias/': () => json(200, [CATEGORIA_MENSALIDADE, CATEGORIA_PATROCINIO]),
      'GET /api/v1/financeiro/chaves-pix/': () => json(200, [CHAVE_PIX_PADRAO]),
      'POST /api/v1/financeiro/recorrencias/': () => json(201, recorrenciaFalsa()),
    },
    '/recorrencia/nova',
  )
  await fireEvent.press(await screen.findByRole('radio', { name: PESSOA_BRUNO.nome }))
  await fireEvent.press(await screen.findByRole('radio', { name: CATEGORIA_PATROCINIO.nome }))
  await escrever('Descrição', 'Patrocínio mensal')
  await escrever('Valor (R$)', '1.500,00')
  await escrever('Dia do vencimento', '10')
  return { falsa, botao: () => screen.getByRole('button', { name: 'Criar recorrência' }) }
}

async function suspensaoNova(): Promise<Aberto> {
  const falsa = await abrirEm(
    {
      'GET /api/v1/financeiro/pessoas/': () => json(200, [PESSOA_BRUNO, PESSOA_CARLA]),
      'GET /api/v1/financeiro/recorrencias/': () => json(200, []),
      'POST /api/v1/financeiro/suspensoes/': () => json(201, {}),
    },
    '/suspensao/nova',
  )
  await fireEvent.press(await screen.findByRole('radio', { name: PESSOA_BRUNO.nome }))
  await fireEvent.changeText(screen.getByTestId('suspensao-inicio'), '10/12/2026')
  await escrever('Justificativa', 'Viagem a trabalho.')
  return { falsa, botao: () => screen.getByRole('button', { name: 'Suspender' }) }
}

async function orcamentoDoEvento(): Promise<Aberto> {
  const evento = detalheDoEvento({ envolve_custo: true, acoes: ['vincular_orcamento'] })
  const falsa = apiDeEventos(['ver_eventos'], {
    ...rotasDoDetalheDoEvento(evento),
    [REFERENCIAS]: () => json(200, referenciasDoGasto()),
    [`POST /api/v1/eventos/${ID_DO_EVENTO}/orcamento/`]: () => json(201, evento),
  })
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(`/evento/${ID_DO_EVENTO}`))
  await fireEvent.press(await screen.findByTestId('evento-acao-vincular_orcamento'))
  await fireEvent.press(await screen.findByRole('radio', { name: SETOR_BASE.nome }))
  await escrever('Descrição do item 1', 'Arbitragem')
  await escrever('Valor do item 1 (R$)', '400')
  return { falsa, botao: () => screen.getByTestId('evento-confirmar-vincular_orcamento') }
}

async function entradaValidar(): Promise<Aberto> {
  const falsa = await abrirEm(
    {
      ...rotasDoDetalheDaEntrada(entradaFalsa({ id: ID_DA_ENTRADA, acoes: ['validar'] })),
      [MOTIVOS]: () => json(200, [MOTIVO]),
      [`POST /api/v1/financeiro/entradas/${ID_DA_ENTRADA}/validar/`]: () => json(200, entradaFalsa()),
    },
    `/entrada/${ID_DA_ENTRADA}`,
  )
  await fireEvent.press(await screen.findByTestId('acao-entrada-validar'))
  await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
  return { falsa, botao: () => screen.getByTestId('entrada-confirmar-validar') }
}

async function isencaoDaCobranca(): Promise<Aberto> {
  const falsa = await abrirEm(
    {
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: ['ver_cobrancas'] }),
      [`GET /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/`]: () =>
        json(200, detalheDaCobranca({ id: ID_DA_COBRANCA, acoes: ['isentar'] })),
      [`GET /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/historico/`]: () => json(200, []),
      [`POST /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/isentar/`]: () => json(200, {}),
    },
    `/cobranca/${ID_DA_COBRANCA}`,
  )
  await fireEvent.press(await screen.findByTestId('acao-cobranca-isentar'))
  await escrever('Justificativa', 'Atleta isento por deliberação')
  return { falsa, botao: () => screen.getByTestId('acao-confirmar-isentar') }
}

async function aprovacaoDaSolicitacao(): Promise<Aberto> {
  const falsa = apiDoDetalhe(
    { acoes: ['aprovar'] },
    { [MOTIVOS]: () => json(200, [MOTIVO]), [comando('aprovar')]: () => json(200, {}) },
  )
  await abrirDetalhe(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Aprovar' }))
  await fireEvent.press(await screen.findByRole('radio', { name: MOTIVO.texto }))
  return { falsa, botao: () => screen.getByTestId('acao-confirmar') }
}

async function reenvioDoGasto(): Promise<Aberto> {
  const falsa = apiDoDetalhe(
    {
      situacao: 'CONTESTADA',
      tipo_nome: 'Solicitação de gasto',
      versoes: [versao({ conteudo: CONTEUDO_DO_GASTO, resumo: 'Bolas de treino' })],
      acoes: ['reenviar'],
    },
    {
      [REFERENCIAS]: () =>
        json(
          200,
          referenciasDoGasto({
            categorias_saida: [{ id: CONTEUDO_DO_GASTO.categoria_id, nome: 'Material esportivo' }],
            setores: [{ id: CONTEUDO_DO_GASTO.setor_id, nome: 'Futebol' }],
          }),
        ),
      [comando('reenviar')]: () => json(200, {}),
    },
  )
  await abrirDetalhe(falsa)
  await fireEvent.press(await screen.findByRole('button', { name: 'Reenviar' }))
  await screen.findByLabelText('Descrição do item 1')
  return { falsa, botao: () => screen.getByTestId('versao-confirmar-reenviar') }
}

const CASOS: [string, string, () => Promise<Aberto>][] = [
  [
    'nova cobrança',
    'POST /api/v1/financeiro/cobrancas/',
    () => cobrancaAvulsa(() => json(201, detalheDaCobranca())),
  ],
  ['cobrança em lote', 'POST /api/v1/financeiro/cobrancas/lote/', cobrancaEmLote],
  ['nova entrada', 'POST /api/v1/financeiro/entradas/', entradaNova],
  ['pedir gasto', GASTOS, pedidoDeGasto],
  [
    'pagamento da cobrança',
    `POST /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/pagamentos/`,
    pagamentoDaCobranca,
  ],
  ['envio do recurso', `POST ${SAIDA}/envios/`, envioDoRecurso],
  ['prestação de contas', `POST ${SAIDA}/prestacoes/`, prestacaoDeContas],
  ['devolução da sobra', `POST ${SAIDA}/devolucoes/`, devolucaoDaSobra],
  ['complemento', `POST ${SAIDA}/complementos/`, complemento],
  ['nova recorrência', 'POST /api/v1/financeiro/recorrencias/', recorrenciaNova],
  ['orçamento do evento', `POST /api/v1/eventos/${ID_DO_EVENTO}/orcamento/`, orcamentoDoEvento],
  ['liquidar a saída', `POST ${SAIDA}/liquidar/`, liquidacao],
  ['devolver a prestação', `POST ${SAIDA}/devolver-prestacao/`, devolverPrestacao],
  ['validar a entrada', `POST /api/v1/financeiro/entradas/${ID_DA_ENTRADA}/validar/`, entradaValidar],
  ['isentar a cobrança', `POST /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/isentar/`, isencaoDaCobranca],
  ['suspender cobranças', 'POST /api/v1/financeiro/suspensoes/', suspensaoNova],
  ['aprovar a solicitação', comando('aprovar'), aprovacaoDaSolicitacao],
  ['reenviar o gasto', comando('reenviar'), reenvioDoGasto],
]

describe('dois toques antes do redesenho', () => {
  it.each(CASOS)('%s: sai um pedido só', async (_, rota, abrir) => {
    const { falsa, botao } = await abrir()

    await doisToques(botao())

    expect(contar(falsa, rota)).toBe(1)
  })

  it('pedir gasto com cotação: o arquivo sobe uma vez só', async () => {
    const { falsa, botao } = await pedidoDeGasto()

    await doisToques(botao())

    expect(contar(falsa, COTACOES)).toBe(1)
  })
})

describe('depois de uma recusa', () => {
  it('a trava solta e o botão envia de novo', async () => {
    const { falsa, botao } = await cobrancaAvulsa(
      erroDaApi(422, 'VALIDATION_ERROR', 'Confira os campos.', { valor: ['Valor inválido.'] }),
    )

    await doisToques(botao())
    await fireEvent.press(botao())
    await esperar()

    expect(contar(falsa, 'POST /api/v1/financeiro/cobrancas/')).toBe(2)
  })
})
