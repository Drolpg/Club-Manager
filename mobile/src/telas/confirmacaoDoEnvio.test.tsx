// O formulário que fica na tela depois de enviar mostra que deu certo onde a pessoa está olhando, diz isso ao
// leitor de tela e leva ao que foi criado. Sem isso, ela acha que não foi e envia de novo.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'
import { AccessibilityInfo, Alert, ScrollView } from 'react-native'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  abrirCatalogo,
  apiDosCatalogos,
  CADASTRAR_CHAVE_PIX,
  categoria,
  categoriaFinanceira,
  chavePix,
  CRIAR_MOTIVO,
  motivo,
  rotaDeCriarCategoria,
} from '@/test/catalogosFalsos'
import {
  CATEGORIA_PATROCINIO,
  entradaFalsa,
  recorrenciaFalsa,
  rotasDeEntradas,
  rotasDoDetalheDaEntrada,
  suspensaoFalsa,
} from '@/test/entradasERecorrenciasFalso'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  CHAVE_PIX_PADRAO,
  detalheDaCobranca,
  PESSOA_BRUNO,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { abrirMarca, apiDaMarca, marcaVigente, SALVAR_MARCA } from '@/test/marcaGestaoFalsa'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import { abrirItens, apiDasPermissoes, item, rotaDeCriarItem } from '@/test/permissoesFalsas'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const F = '/api/v1/financeiro'
const COBRANCA = detalheDaCobranca()
const RECORRENCIA = recorrenciaFalsa({ acoes: ['editar'] })

let anunciar: jest.SpyInstance
let rolar: jest.SpyInstance

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  anunciar = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
  rolar = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined)
})

afterEach(() => {
  jest.restoreAllMocks()
})

const ditas = (texto: string) => anunciar.mock.calls.filter(([dito]) => dito === texto).length
const idasAoAlto = () => rolar.mock.calls.filter(([para]) => para?.y === 0).length
const tocarNaAba = (nome: string) => fireEvent.press(screen.getByRole('tab', { name: nome }))
const tocar = async (nome: string) => fireEvent.press(await screen.findByRole('button', { name: nome }))
const marcar = async (nome: string) => fireEvent.press(await screen.findByRole('radio', { name: nome }))
const digitar = (rotulo: string, texto: string) =>
  fireEvent.changeText(screen.getByLabelText(rotulo), texto)

function apiDoFinanceiro(extras: Record<string, Responder> = {}) {
  const acoes = [
    'ver_cobrancas',
    'criar_cobranca',
    'criar_cobrancas_em_lote',
    'ver_entradas',
    'registrar_entrada',
    'ver_recorrencias',
    'criar_recorrencia',
    'ver_suspensoes',
    'criar_suspensao',
  ]
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      ...rotasDeEntradas([entradaFalsa()]),
      ...rotasDoDetalheDaEntrada(entradaFalsa()),
      [`GET ${F}/acoes/`]: () => json(200, { acoes }),
      [`GET ${F}/pessoas/`]: () => json(200, [PESSOA_BRUNO]),
      [`GET ${F}/categorias/`]: () => json(200, [CATEGORIA_MENSALIDADE, CATEGORIA_PATROCINIO]),
      [`GET ${F}/chaves-pix/`]: () => json(200, [CHAVE_PIX_PADRAO]),
      [`GET ${F}/cobrancas/`]: () => json(200, { itens: [], tem_mais: false }),
      [`GET ${F}/cobrancas/${COBRANCA.id}/`]: () => json(200, COBRANCA),
      [`GET ${F}/recorrencias/`]: () => json(200, [RECORRENCIA]),
      [`GET ${F}/suspensoes/`]: () => json(200, []),
      [`POST ${F}/entradas/`]: () => json(201, entradaFalsa()),
      [`POST ${F}/cobrancas/`]: () => json(201, COBRANCA),
      [`POST ${F}/cobrancas/lote/`]: () => json(201, [COBRANCA]),
      [`POST ${F}/recorrencias/`]: () => json(201, RECORRENCIA),
      [`POST ${F}/recorrencias/${RECORRENCIA.id}/editar/`]: () => json(200, RECORRENCIA),
      [`POST ${F}/suspensoes/`]: () => json(201, suspensaoFalsa()),
      ...extras,
    }),
  )
}

async function abrirNoFinanceiro(api: ReturnType<typeof apiFinanceiroFalsa>, destino: Href) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await tocarNaAba('Financeiro')
  await act(async () => router.push(destino))
}

const preencherEntrada = async () => {
  await marcar(CATEGORIA_PATROCINIO.nome)
  await digitar('Valor (R$)', '15')
  await digitar('Origem', 'Rifa')
}

const FORMULARIOS = [
  {
    nome: 'nova entrada',
    destino: '/entrada/nova',
    preencher: preencherEntrada,
    enviar: 'Registrar entrada',
    rota: `POST ${F}/entradas/`,
    aviso: 'Entrada registrada.',
    ver: 'Ver entrada',
    outra: 'Registrar outra',
    chegada: () => screen.findByTestId('detalhe-da-entrada'),
  },
  {
    nome: 'nova cobrança',
    destino: '/cobranca/nova',
    preencher: async () => {
      await marcar(PESSOA_BRUNO.nome)
      await marcar(CATEGORIA_MENSALIDADE.nome)
    },
    enviar: 'Criar cobrança',
    rota: `POST ${F}/cobrancas/`,
    aviso: 'Cobrança criada.',
    ver: 'Ver cobrança',
    outra: 'Criar outra',
    chegada: () => screen.findByTestId('detalhe-da-cobranca'),
  },
  {
    nome: 'cobrança em lote',
    destino: '/cobranca/lote',
    preencher: async () => {
      await fireEvent.press(await screen.findByTestId(`devedor-${PESSOA_BRUNO.id}`))
      await marcar(CATEGORIA_MENSALIDADE.nome)
    },
    enviar: 'Criar em lote',
    confirmar: 'lote-confirmar',
    rota: `POST ${F}/cobrancas/lote/`,
    aviso: 'Cobranças criadas.',
    ver: 'Ver cobranças',
    outra: 'Criar outras',
    chegada: () => screen.findByRole('button', { name: 'Cobrança em lote' }),
  },
  {
    nome: 'nova recorrência',
    destino: '/recorrencia/nova',
    preencher: async () => {
      await marcar(PESSOA_BRUNO.nome)
      await marcar(CATEGORIA_MENSALIDADE.nome)
    },
    enviar: 'Criar recorrência',
    rota: `POST ${F}/recorrencias/`,
    aviso: 'Recorrência criada.',
    ver: 'Ver recorrências',
    outra: 'Criar outra',
    chegada: () => screen.findByTestId('recorrencias-lista'),
  },
  {
    nome: 'nova suspensão',
    destino: '/suspensao/nova',
    preencher: async () => {
      await marcar(PESSOA_BRUNO.nome)
      await digitar('Justificativa', 'Viagem.')
    },
    enviar: 'Suspender',
    rota: `POST ${F}/suspensoes/`,
    aviso: 'Suspensão criada.',
    ver: 'Ver suspensões',
    outra: 'Criar outra',
    chegada: () => screen.findByTestId('suspensoes-lista'),
  },
] as const

describe.each(FORMULARIOS)('$nome', (caso) => {
  async function enviar() {
    const api = apiDoFinanceiro()
    await abrirNoFinanceiro(api, caso.destino)
    await caso.preencher()
    rolar.mockClear()
    await tocar(caso.enviar)
    if ('confirmar' in caso) await fireEvent.press(screen.getByTestId(caso.confirmar))
    await screen.findByText(caso.aviso)
    return api
  }

  it('sobe até a confirmação, a diz uma vez e leva ao que foi criado', async () => {
    const api = await enviar()
    expect(idasAoAlto()).toBe(1)
    expect(ditas(caso.aviso)).toBe(1)

    await tocar(caso.ver)

    expect(await caso.chegada()).toBeOnTheScreen()
    expect(screen.queryByTestId('descarte-confirmar')).toBeNull()
    expect(api.pedidos.filter((pedido) => pedido.rota === caso.rota)).toHaveLength(1)
  })

  it(`"${caso.outra}" tira a confirmação e deixa o formulário vazio, sem enviar`, async () => {
    const api = await enviar()

    await tocar(caso.outra)

    expect(screen.queryByText(caso.aviso)).toBeNull()
    expect(screen.getByRole('button', { name: caso.enviar })).toBeDisabled()
    expect(api.pedidos.filter((pedido) => pedido.rota === caso.rota)).toHaveLength(1)
  })
})

it('a segunda entrada seguida também é confirmada', async () => {
  await abrirNoFinanceiro(apiDoFinanceiro(), '/entrada/nova')
  for (const vez of [1, 2]) {
    await preencherEntrada()
    await tocar('Registrar entrada')
    await waitFor(() => expect(ditas('Entrada registrada.')).toBe(vez))
  }
})

it('a recusa não mostra confirmação nem sobe a tela', async () => {
  const recusa = () => json(422, { code: 'DATA_FUTURA', message: 'A data não pode ser futura.' })
  await abrirNoFinanceiro(apiDoFinanceiro({ [`POST ${F}/entradas/`]: recusa }), '/entrada/nova')
  await preencherEntrada()
  rolar.mockClear()
  await tocar('Registrar entrada')

  await waitFor(() => expect(screen.getByRole('button', { name: 'Registrar entrada' })).toBeEnabled())
  expect(screen.queryByRole('button', { name: 'Ver entrada' })).toBeNull()
  expect(idasAoAlto()).toBe(0)
})

it('com a pessoa em outra aba, a confirmação espera ela voltar e não a tira de onde está', async () => {
  let responder: (resposta: Response) => void = () => undefined
  const presa = () => new Promise<Response>((resolver) => (responder = resolver))
  await abrirNoFinanceiro(apiDoFinanceiro({ [`POST ${F}/entradas/`]: presa }), '/entrada/nova')
  await preencherEntrada()
  await tocar('Registrar entrada')
  await tocarNaAba('Início')
  rolar.mockClear()

  await act(async () => responder(json(201, entradaFalsa())))
  await act(async () => void (await jest.advanceTimersByTimeAsync(500)))
  expect(ditas('Entrada registrada.')).toBe(0)
  expect(idasAoAlto()).toBe(0)
  expect(screen.getByText(/^Olá/)).toBeOnTheScreen()

  await tocarNaAba('Financeiro')
  expect(await screen.findByText('Entrada registrada.')).toBeOnTheScreen()
  await waitFor(() => expect(ditas('Entrada registrada.')).toBe(1))
  expect(idasAoAlto()).toBe(1)
})

it('editar recorrência sobe até a confirmação e a diz, sem oferecer criar outra', async () => {
  await abrirNoFinanceiro(apiDoFinanceiro(), `/recorrencia/${RECORRENCIA.id}/editar`)
  await screen.findByLabelText('Descrição')
  await digitar('Descrição', 'Mensalidade nova')
  rolar.mockClear()
  await tocar('Salvar alterações')

  const aviso = 'Pronto: a recorrência foi atualizada.'
  await screen.findByText(aviso)
  expect(idasAoAlto()).toBe(1)
  expect(ditas(aviso)).toBe(1)
  expect(screen.queryByRole('button', { name: 'Criar outra' })).toBeNull()
})

describe('cadastros: a confirmação fica fora da rolagem e é dita', () => {
  const NA_LISTA = 'Pronto: o novo item está na lista.'
  const cargos = () =>
    abrirItens(
      apiDasPermissoes(undefined, { [rotaDeCriarItem('cargos')]: () => json(201, item(1)) }),
      'cargos',
    )
  const catalogo = (caminho: string, titulo: string, rota: string, criado: unknown) =>
    abrirCatalogo(apiDosCatalogos({ [rota]: () => json(201, criado) }), caminho, titulo)

  const CASOS: [string, () => Promise<unknown>, () => Promise<unknown>][] = [
    [
      'cargos',
      cargos,
      async () => {
        await digitar('Novo cargo', 'Tesouraria')
        await tocar('Criar')
      },
    ],
    [
      'motivos',
      () => catalogo('/motivos', 'Motivos de decisão', CRIAR_MOTIVO, motivo(1)),
      async () => {
        await screen.findByRole('header', { name: 'Estorno de teste' })
        await fireEvent.press(screen.getByRole('button', { name: /^Tipo de decisão,/ }))
        await marcar('Estorno de teste')
        await digitar('Novo motivo', 'Em duplicidade')
        await tocar('Criar')
      },
    ],
    [
      'categorias financeiras',
      () =>
        catalogo(
          '/categorias-financeiras',
          'Categorias financeiras',
          rotaDeCriarCategoria('financeiro'),
          categoriaFinanceira(1),
        ),
      async () => {
        await digitar('Nome', 'Transporte')
        await tocar('Criar categoria')
      },
    ],
    [
      'categorias de evento',
      () =>
        catalogo(
          '/categorias-de-evento',
          'Categorias de evento',
          rotaDeCriarCategoria('eventos'),
          categoria(1),
        ),
      async () => {
        await digitar('Nova categoria', 'Treino')
        await tocar('Criar categoria')
      },
    ],
    [
      'chaves Pix',
      () => catalogo('/chaves-pix', 'Chaves Pix', CADASTRAR_CHAVE_PIX, chavePix(1)),
      async () => {
        const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
        await digitar('Chave', 'novo@clube.example')
        await tocar('Cadastrar chave Pix')
        await act(async () => alerta.mock.calls.at(-1)?.[2]?.[1]?.onPress?.())
      },
    ],
  ]

  it.each(CASOS)('%s', async (_nome, abrir, criar) => {
    await abrir()
    await criar()

    const aviso = await screen.findByText(NA_LISTA)
    expect(ditas(NA_LISTA)).toBe(1)
    for (let pai = aviso.parent; pai; pai = pai.parent) expect(pai.type).not.toBe('RCTScrollView')
  })
})

it('a marca salva é dita ao leitor de tela', async () => {
  await abrirMarca(apiDaMarca({ [SALVAR_MARCA]: () => json(200, marcaVigente()) }))
  await screen.findByDisplayValue('Esporte Clube Exemplo')
  await digitar('Nome do clube', 'Clube Novo')
  await tocar('Salvar identidade')

  await screen.findByText('Identidade salva com sucesso.')
  expect(ditas('Identidade salva com sucesso.')).toBe(1)
})
