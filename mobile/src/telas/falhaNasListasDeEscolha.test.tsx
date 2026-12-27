// Quando uma lista de opções não chega, o formulário ou o filtro diz o que houve e oferece tentar de novo, em
// vez de aparecer vazio ou, na chave Pix, como se só existisse a padrão do clube (RF-171).
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { abrirAprovacoes, apiDasAprovacoes, TIPOS } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  apiDeDocumentos,
  CATEGORIA_FINANCEIRA,
  documentoDaLista,
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
  REFERENCIAS_DA_COMUNICACAO,
  referenciasDaComunicacao,
} from '@/test/documentosFalsos'
import {
  recorrenciaFalsa,
  rotasDeEntradas,
  suspensaoFalsa,
} from '@/test/entradasERecorrenciasFalso'
import { apiDeEventos, CATEGORIAS_DE_EVENTO, categoriasDeEvento } from '@/test/eventosFalsos'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  CHAVE_PIX_PADRAO,
  detalheDaCobranca,
  itemDeCobranca,
  paginaDeCobrancas,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { CATEGORIA_TRANSPORTE, REFERENCIAS_DE_GASTOS, rotasDeSaidas } from '@/test/saidasELancamentosFalso'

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

const PESSOAS = 'GET /api/v1/financeiro/pessoas/'
const CATEGORIAS = 'GET /api/v1/financeiro/categorias/'
const CHAVES = 'GET /api/v1/financeiro/chaves-pix/'
const RECORRENCIAS = 'GET /api/v1/financeiro/recorrencias/'
const SUSPENSOES = 'GET /api/v1/financeiro/suspensoes/'
const GASTOS = 'GET /api/v1/financeiro/referencias-gastos/'
const FALHA = 'Falhou ao consultar.'
const ID_DA_COBRANCA = '0190e000-0000-7000-8000-000000000401'
const CHAVE_DO_PATROCINIO = {
  ...CHAVE_PIX_PADRAO,
  id: '0190d000-0000-7000-8000-000000000077',
  chave: 'patrocinio@clube.example',
  nome_recebedor: 'Clube Patrocínio',
  padrao: false,
}

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  limparComprovantesFalsos()
  guardado.set('cm.token', 'cma_guardado')
})

afterEach(() => {
  jest.restoreAllMocks()
})

/** Falha na primeira consulta e responde depois. */
function falhaUmaVez(depois: Responder): Responder {
  let falhou = false
  return (pedido) => {
    if (falhou) return depois(pedido)
    falhou = true
    return erroDaApi(500, 'ERRO_DE_TESTE', FALHA)()
  }
}

const RESPOSTAS: Record<string, Responder> = {
  [PESSOAS]: () => json(200, [PESSOA_BRUNO]),
  [CATEGORIAS]: () => json(200, [CATEGORIA_MENSALIDADE]),
  [CHAVES]: () => json(200, [CHAVE_PIX_PADRAO, CHAVE_DO_PATROCINIO]),
  [RECORRENCIAS]: () => json(200, [recorrenciaFalsa()]),
}

const TUDO = [
  'ver_cobrancas',
  'criar_cobranca',
  'criar_cobrancas_em_lote',
  'ver_entradas',
  'registrar_entrada',
  'ver_recorrencias',
  'criar_recorrencia',
  'ver_suspensoes',
  'criar_suspensao',
  'ver_saidas',
  'ver_lancamentos',
]

function apiDoFinanceiro(extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...rotasDeEntradas([]),
      ...rotasDeSaidas([]),
      'GET /api/v1/financeiro/acoes/': () => json(200, { acoes: TUDO }),
      'GET /api/v1/financeiro/cobrancas/': paginaDeCobrancas([]),
      [SUSPENSOES]: () => json(200, []),
      ...RESPOSTAS,
      ...extras,
    }),
  )
}

async function abrirEm(falsa: ReturnType<typeof apiFinanceiroFalsa>, destino: string) {
  await abrirApp(falsa)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino as never))
}

async function tentarDeNovo() {
  expect(await screen.findByText(FALHA)).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
}

const opcaoDaChave = /patrocinio@clube\.example/

describe('formulário em que uma lista não chega', () => {
  it.each([
    ['nova cobrança', 'as pessoas', '/cobranca/nova', PESSOAS, PESSOA_BRUNO.nome],
    ['nova cobrança', 'as categorias', '/cobranca/nova', CATEGORIAS, CATEGORIA_MENSALIDADE.nome],
    ['nova cobrança', 'as chaves Pix', '/cobranca/nova', CHAVES, opcaoDaChave],
    ['cobrança em lote', 'as pessoas', '/cobranca/lote', PESSOAS, PESSOA_BRUNO.nome],
    ['cobrança em lote', 'as categorias', '/cobranca/lote', CATEGORIAS, CATEGORIA_MENSALIDADE.nome],
    ['nova entrada', 'as categorias', '/entrada/nova', CATEGORIAS, CATEGORIA_MENSALIDADE.nome],
    ['nova recorrência', 'as pessoas', '/recorrencia/nova', PESSOAS, PESSOA_BRUNO.nome],
    ['nova recorrência', 'as categorias', '/recorrencia/nova', CATEGORIAS, CATEGORIA_MENSALIDADE.nome],
    ['nova recorrência', 'as chaves Pix', '/recorrencia/nova', CHAVES, opcaoDaChave],
    ['nova suspensão', 'as pessoas', '/suspensao/nova', PESSOAS, PESSOA_BRUNO.nome],
  ])('%s: mostra a falha d%s, tenta de novo e traz as opções', async (_t, _l, destino, rota, opcao) => {
    await abrirEm(apiDoFinanceiro({ [rota]: falhaUmaVez(RESPOSTAS[rota]!) }), destino)

    await tentarDeNovo()

    expect(await screen.findByText(opcao)).toBeOnTheScreen()
    expect(screen.queryByText(FALHA)).toBeNull()
  })

  it('editar recorrência sem as chaves: mostra a falha e mantém a chave dela ao salvar', async () => {
    const recorrencia = recorrenciaFalsa({ chave_pix_id: CHAVE_DO_PATROCINIO.id, acoes: ['editar'] })
    const editar = `POST /api/v1/financeiro/recorrencias/${recorrencia.id}/editar/`
    const falsa = apiDoFinanceiro({
      [RECORRENCIAS]: () => json(200, [recorrencia]),
      [CHAVES]: erroDaApi(500, 'ERRO_DE_TESTE', FALHA),
      [editar]: () => json(200, recorrencia),
    })
    await abrirEm(falsa, `/recorrencia/${recorrencia.id}/editar`)

    expect(await screen.findByText(FALHA)).toBeOnTheScreen()
    expect(screen.getByTestId('recorrencia-chave-padrao')).not.toBeChecked()
    await fireEvent.press(screen.getByTestId('recorrencia-enviar'))

    await waitFor(() =>
      expect(falsa.pedidos.find((pedido) => pedido.rota === editar)?.corpo).toMatchObject({
        chave_pix_id: CHAVE_DO_PATROCINIO.id,
      }),
    )
  })

  it('nova suspensão sem as recorrências da pessoa: mostra a falha, tenta de novo e as traz', async () => {
    await abrirEm(
      apiDoFinanceiro({ [RECORRENCIAS]: falhaUmaVez(RESPOSTAS[RECORRENCIAS]!) }),
      '/suspensao/nova',
    )
    await fireEvent.press(await screen.findByText(PESSOA_BRUNO.nome))

    await tentarDeNovo()

    expect(await screen.findByText('Mensalidade do clube')).toBeOnTheScreen()
  })

  it('pagamento em mão sem os recebedores: mostra a falha, tenta de novo e os traz', async () => {
    const falsa = apiDoFinanceiro({
      'GET /api/v1/financeiro/minhas-cobrancas/': paginaDeCobrancas([itemDeCobranca({ id: ID_DA_COBRANCA })]),
      [`GET /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/`]: () =>
        json(200, detalheDaCobranca({ id: ID_DA_COBRANCA, acoes: ['registrar_pagamento'] })),
      [`GET /api/v1/financeiro/cobrancas/${ID_DA_COBRANCA}/historico/`]: () => json(200, []),
      [PESSOAS]: falhaUmaVez(RESPOSTAS[PESSOAS]!),
    })
    await abrirEm(falsa, `/cobranca/${ID_DA_COBRANCA}`)
    await fireEvent.press(await screen.findByTestId('acao-cobranca-registrar_pagamento'))
    await fireEvent.press(await screen.findByTestId('pagamento-forma-em-mao'))

    await tentarDeNovo()

    expect(await screen.findByTestId(`recebedor-${PESSOA_BRUNO.id}`)).toBeOnTheScreen()
  })
})

describe('filtro em que a lista não chega', () => {
  it.each([
    ['cobranças', 'Gestão', 'cobrancas-filtros', CATEGORIAS, CATEGORIA_MENSALIDADE.nome],
    ['entradas', 'Entradas', 'entradas-filtros', CATEGORIAS, CATEGORIA_MENSALIDADE.nome],
    ['lançamentos', 'Lançamentos', 'lancamentos-filtros', CATEGORIAS, CATEGORIA_MENSALIDADE.nome],
    ['saídas', 'Saídas', 'saidas-filtros', GASTOS, CATEGORIA_TRANSPORTE.nome],
  ])('%s: mostra a falha, tenta de novo e traz as opções', async (_nome, area, filtros, rota, opcao) => {
    const depois = RESPOSTAS[rota] ?? (() => json(200, REFERENCIAS_DE_GASTOS))
    await abrirApp(apiDoFinanceiro({ [rota]: falhaUmaVez(depois) }))
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: area }))
    await fireEvent.press(await screen.findByTestId(filtros))

    await tentarDeNovo()

    expect(await screen.findByRole('radio', { name: opcao })).toBeOnTheScreen()
    expect(screen.queryByText(FALHA)).toBeNull()
  })

  it('eventos: mostra a falha, tenta de novo e traz as categorias', async () => {
    await abrirEm(
      apiDeEventos(['ver_eventos'], { [CATEGORIAS_DE_EVENTO]: falhaUmaVez(categoriasDeEvento()) }),
      '/eventos',
    )
    await fireEvent.press(await screen.findByRole('tab', { name: 'Todos os eventos' }))
    await fireEvent.press(await screen.findByTestId('eventos-filtros'))

    await tentarDeNovo()

    expect(await screen.findByRole('radio', { name: 'Jogo' })).toBeOnTheScreen()
  })

  it('aprovações: mostra a falha, tenta de novo e traz os tipos', async () => {
    const tipos = () => json(200, [{ codigo: 'teste.pedido', nome: 'Pedido de teste', tem_valor: true }])
    await abrirAprovacoes(apiDasAprovacoes({ [TIPOS]: falhaUmaVez(tipos) }))
    await fireEvent.press(await screen.findByRole('tab', { name: 'Todas' }))
    await fireEvent.press(await screen.findByTestId('aprovacoes-filtros'))

    await tentarDeNovo()

    expect(await screen.findByRole('radio', { name: 'Pedido de teste' })).toBeOnTheScreen()
    expect(screen.queryByText(FALHA)).toBeNull()
  })

  it('documentos: mostra a falha, tenta de novo e traz as categorias', async () => {
    await abrirEm(
      apiDeDocumentos(['ver_documentos'], {
        [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()]),
        [REFERENCIAS_DA_COMUNICACAO]: falhaUmaVez(referenciasDaComunicacao()),
      }),
      '/documentos',
    )
    await fireEvent.press(await screen.findByTestId('documentos-filtros'))

    await tentarDeNovo()

    expect(await screen.findByRole('radio', { name: CATEGORIA_FINANCEIRA.nome })).toBeOnTheScreen()
  })

  // Com uma pessoa escolhida, as pessoas do filtro vêm de outra consulta, que pode falhar sozinha.
  it.each([
    ['recorrências', 'Recorrências', 'recorrencias', RECORRENCIAS, () => [recorrenciaFalsa()]],
    ['suspensões', 'Suspensões', 'suspensoes', SUSPENSOES, () => [suspensaoFalsa()]],
  ])('pessoas de %s: mostra a falha, tenta de novo e as traz', async (_n, area, prefixo, rota, itens) => {
    const semPessoaETodas = falhaUmaVez(() => json(200, itens()))
    const responder: Responder = (pedido) => {
      const parametros = new URL(pedido.url).searchParams
      const daPessoa = parametros.has('devedor_id') || parametros.has('diretor_id')
      return parametros.get('todas') === 'true' && !daPessoa ? semPessoaETodas(pedido) : json(200, itens())
    }
    await abrirApp(apiDoFinanceiro({ [rota]: responder }))
    await screen.findByText(/^Olá/)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Financeiro' }))
    await fireEvent.press(await screen.findByRole('tab', { name: area }))
    await fireEvent.press(await screen.findByTestId(`${prefixo}-filtros`))
    const pessoa = await screen.findByTestId(new RegExp(`^${prefixo}-pessoa-0`))
    const idDaPessoa = pessoa.props.testID as string
    await fireEvent.press(pessoa)
    await fireEvent.press(screen.getByTestId(`${prefixo}-situacao-todas`))

    await tentarDeNovo()

    expect(await screen.findByTestId(idDaPessoa)).toBeOnTheScreen()
    expect(screen.queryByText(FALHA)).toBeNull()
  })
})
