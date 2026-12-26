import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router, type Href } from 'expo-router'
import { StyleSheet } from 'react-native'

import { json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import { DETALHE_DO_COMUNICADO, detalheDoComunicado, ID_DO_COMUNICADO } from '@/test/comunicadosFalsos'
import { limparComprovantesFalsos } from '@/test/comprovantesFalsos'
import {
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
  REFERENCIAS_DA_COMUNICACAO,
} from '@/test/documentosFalsos'
import { recorrenciaFalsa } from '@/test/entradasERecorrenciasFalso'
import {
  ID_DO_EVENTO,
  REFERENCIAS_DO_EVENTO,
  referenciasDoEvento,
  rotasDoDetalheDoEvento,
} from '@/test/eventosFalsos'
import {
  apiFinanceiroFalsa,
  CATEGORIA_MENSALIDADE,
  CHAVE_PIX_PADRAO,
  detalheDaCobranca,
  rotasBaseFinanceiro,
} from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'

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
  mockEscala = 1
})

const id = (serie: string, numero: number) => `0190d000-0000-7000-8000-${serie}000000000${numero}`
const varios = (serie: string, nome: string) =>
  [1, 2, 3, 4, 5].map((numero) => ({ id: id(serie, numero), nome: `${nome} ${numero}` }))

const PESSOAS = varios('aa', 'Pessoa')
const CATEGORIAS = varios('bb', 'Categoria')
const RECORRENCIAS = [1, 2, 3, 4].map((numero) =>
  recorrenciaFalsa({ id: id('cc', numero), descricao: `Mensalidade ${numero}`, valor: '95.00' }),
)
const CHAVES = [1, 2, 3, 4].map((numero) => ({
  ...CHAVE_PIX_PADRAO,
  id: id('dd', numero),
  chave: `pix${numero}@clube.example`,
  padrao: numero === 1,
}))
const CRIAR = 'POST /api/v1/financeiro/cobrancas/'

const ROTAS: Record<string, Responder> = {
  'GET /api/v1/financeiro/pessoas/': () => json(200, PESSOAS),
  'GET /api/v1/financeiro/categorias/': () =>
    json(
      200,
      CATEGORIAS.map((categoria) => ({ ...CATEGORIA_MENSALIDADE, ...categoria })),
    ),
  'GET /api/v1/financeiro/chaves-pix/': () => json(200, CHAVES),
  'GET /api/v1/financeiro/recorrencias/': () => json(200, RECORRENCIAS),
  [REFERENCIAS_DO_EVENTO]: referenciasDoEvento({
    categorias: CATEGORIAS,
    precisa_indicar_aprovador: true,
    aprovadores_elegiveis: PESSOAS,
  }),
  ...rotasDoDetalheDoEvento(),
  [REFERENCIAS_DA_COMUNICACAO]: () => json(200, { categorias: CATEGORIAS, tipos: [], reacoes: [] }),
  [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([]),
  [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado()),
  [CRIAR]: () => json(201, detalheDaCobranca()),
}

async function abrir(destino: string) {
  const api = apiFinanceiroFalsa(rotasBaseFinanceiro(ROTAS))
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino as Href))
  return api
}

type Elemento = { props: { style?: unknown } }
const estilo = (elemento: Elemento) =>
  StyleSheet.flatten(elemento.props.style as never) as Record<string, unknown>
const campo = (nome: string | RegExp) => screen.getByRole('button', { name: nome })

interface Formulario {
  nome: string
  destino: string
  rolagem: string
  /** Os títulos dos cartões, na ordem da tela. */
  cartoes: string[]
  /** Os campos com mais de quatro opções, fechados. */
  campos: string[]
  /** O que se digita, na ordem da tela. */
  digitados: string[]
}

const DADOS_DO_EVENTO = [
  'Título',
  'Descrição (opcional)',
  'Data (dd/mm/aaaa)',
  'Hora (hh:mm)',
  'Local',
]
const DADOS_DA_RECORRENCIA = [
  'Descrição',
  'Valor (R$)',
  'Dia do vencimento',
  'Antecedência (dias)',
  'Limite de inadimplência (dias)',
]

const FORMULARIOS: Formulario[] = [
  {
    nome: 'cobrança nova',
    destino: '/cobranca/nova',
    rolagem: 'nova-cobranca',
    cartoes: ['Devedor', 'Categoria', 'Dados da cobrança', 'Chave Pix'],
    campos: [
      'Devedor, Escolha uma pessoa',
      'Categoria, Escolha a categoria',
      'Chave Pix, Chave padrão do clube',
    ],
    digitados: ['Descrição', 'Valor (R$)', 'Vencimento', 'Limite de inadimplência (dias)'],
  },
  {
    nome: 'cobrança em lote',
    destino: '/cobranca/lote',
    rolagem: 'lote-cobrancas',
    cartoes: ['Pessoas', 'Categoria', 'Dados da cobrança'],
    campos: ['Categoria, Escolha a categoria'],
    digitados: ['Buscar pessoa', 'Descrição', 'Valor (R$)', 'Vencimento'],
  },
  {
    nome: 'entrada',
    destino: '/entrada/nova',
    rolagem: 'nova-entrada',
    cartoes: ['Categoria', 'Dados da entrada', 'Comprovante (opcional)'],
    campos: ['Categoria, Escolha a categoria'],
    digitados: ['Valor (R$)', 'Data', 'Origem', 'Evidência em texto'],
  },
  {
    nome: 'evento novo',
    destino: '/evento/novo',
    rolagem: 'propor-evento',
    cartoes: ['Sobre o evento', 'Categoria', 'Aprovador indicado'],
    campos: ['Categoria, Escolha…', 'Aprovador indicado, Escolha quem vai decidir este pedido.'],
    digitados: DADOS_DO_EVENTO,
  },
  {
    nome: 'editar evento',
    destino: `/evento/${ID_DO_EVENTO}/editar`,
    rolagem: 'editar-evento',
    cartoes: ['Sobre o evento', 'Categoria'],
    campos: ['Categoria, Jogo'],
    digitados: [...DADOS_DO_EVENTO, 'Justificativa (obrigatória se recusado)'],
  },
  {
    nome: 'comunicado novo',
    destino: '/comunicado/novo',
    rolagem: 'publicar-comunicado',
    cartoes: ['Tipo', 'Conteúdo', 'Documentos da aba'],
    campos: [],
    digitados: ['Título', 'Texto'],
  },
  {
    nome: 'editar comunicado',
    destino: `/comunicado/${ID_DO_COMUNICADO}/editar`,
    rolagem: 'editar-comunicado',
    cartoes: ['Conteúdo', 'Documentos da aba'],
    campos: [],
    digitados: ['Título', 'Texto'],
  },
  {
    nome: 'documento',
    destino: '/documento/novo',
    rolagem: 'enviar-documento',
    cartoes: ['Sobre o documento', 'Categoria', 'Arquivo'],
    campos: ['Categoria, Escolha…'],
    digitados: ['Título', 'Descrição (opcional)'],
  },
  {
    nome: 'ata',
    destino: '/documento/ata',
    rolagem: 'registrar-ata',
    cartoes: ['Sobre a ata', 'Arquivo'],
    campos: [],
    digitados: ['Título', 'Descrição (opcional)', 'Data da reunião (dd/mm/aaaa)'],
  },
  {
    nome: 'recorrência nova',
    destino: '/recorrencia/nova',
    rolagem: 'formulario-de-recorrencia',
    cartoes: ['Pessoa', 'Categoria', 'Dados da cobrança', 'Periodicidade', 'Vencimento', 'Chave Pix'],
    campos: [
      'Pessoa, Escolha uma pessoa',
      'Categoria, Escolha a categoria',
      'Chave Pix, Chave padrão do clube',
    ],
    digitados: [...DADOS_DA_RECORRENCIA, 'A partir de (opcional)'],
  },
  {
    nome: 'editar recorrência',
    destino: `/recorrencia/${id('cc', 1)}/editar`,
    rolagem: 'formulario-de-recorrencia',
    cartoes: ['Categoria', 'Dados da cobrança', 'Vencimento', 'Chave Pix'],
    campos: [],
    digitados: DADOS_DA_RECORRENCIA,
  },
  {
    nome: 'suspensão',
    destino: '/suspensao/nova',
    rolagem: 'nova-suspensao',
    cartoes: ['Pessoa', 'Período e motivo'],
    campos: ['Pessoa, Escolha uma pessoa'],
    digitados: ['Início', 'Fim (opcional)', 'Justificativa'],
  },
]

describe.each(FORMULARIOS)('$nome no formato de "Pedir gasto" (RNF-21)', (formulario) => {
  it('tem as medidas, os cartões com título e os campos na mesma ordem', async () => {
    await abrir(formulario.destino)
    const rolagem = await screen.findByTestId(formulario.rolagem)
    const conteudo = { props: { style: rolagem.props.contentContainerStyle } }
    expect(estilo(conteudo)).toMatchObject({ paddingHorizontal: 16, gap: 14 })
    for (const nome of formulario.campos) {
      expect(await screen.findByRole('button', { name: nome })).toBeOnTheScreen()
    }

    const dentro = within(rolagem)
    const titulos = dentro.getAllByRole('header').map((titulo) => titulo.props.children)
    expect(titulos).toEqual(formulario.cartoes)
    const digitados = dentro
      .getAllByLabelText(/./)
      .filter((elemento) => elemento.type === 'TextInput')
      .map((elemento) => elemento.props.accessibilityLabel)
    expect(digitados).toEqual(formulario.digitados)
    expect(within(campo('Voltar')).getByText('‹ Voltar')).toBeOnTheScreen()
  })
})

describe('o campo de escolha nos formulários longos (RNF-21)', () => {
  it.each([1, 2])('na cobrança, busca, escolhe e envia o mesmo corpo, com a letra a %s', async (escala) => {
    mockEscala = escala
    const api = await abrir('/cobranca/nova')
    await fireEvent.press(await screen.findByRole('button', { name: 'Devedor, Escolha uma pessoa' }))
    await fireEvent.changeText(screen.getByTestId('devedor-busca'), '4')
    expect(screen.queryByTestId(`devedor-${PESSOAS[0]!.id}`)).toBeNull()
    await fireEvent.press(screen.getByTestId(`devedor-${PESSOAS[3]!.id}`))
    expect(campo('Devedor, Pessoa 4')).toBeOnTheScreen()
    expect(screen.queryByTestId('devedor-busca')).toBeNull()

    await fireEvent.press(campo('Categoria, Escolha a categoria'))
    await fireEvent.press(screen.getByTestId(`categoria-${CATEGORIAS[1]!.id}`))
    await fireEvent.press(campo('Chave Pix, Chave padrão do clube'))
    await fireEvent.press(screen.getByTestId(`chave-pix-${CHAVES[1]!.id}`))
    // A opção que não tem ID volta a ser escolhida como qualquer outra.
    await fireEvent.press(campo(/^Chave Pix, Chave pix2@clube\.example/))
    await fireEvent.press(screen.getByTestId('chave-pix-padrao'))
    await fireEvent.press(campo('Criar cobrança'))

    await waitFor(() =>
      expect(api.pedidos.find((pedido) => pedido.rota === CRIAR)?.corpo).toMatchObject({
        devedor_id: PESSOAS[3]!.id,
        categoria_id: CATEGORIAS[1]!.id,
        chave_pix_id: null,
      }),
    )
  })

  it('na suspensão, a recorrência escolhida mostra o valor junto', async () => {
    await abrir('/suspensao/nova')
    await fireEvent.press(await screen.findByRole('button', { name: 'Pessoa, Escolha uma pessoa' }))
    await fireEvent.press(screen.getByTestId(`suspensao-pessoa-${PESSOAS[0]!.id}`))
    const nome = 'Recorrência (opcional), Todas as recorrências da pessoa'
    await fireEvent.press(await screen.findByRole('button', { name: nome }))
    await fireEvent.press(screen.getByRole('radio', { name: /^Mensalidade 3, R\$/ }))
    expect(campo(/^Recorrência \(opcional\), Mensalidade 3, R\$/)).toBeOnTheScreen()
  })

  it('no lote, a escolha de várias pessoas continua aberta', async () => {
    await abrir('/cobranca/lote')
    for (const nome of ['Pessoa 1', 'Pessoa 5']) {
      await fireEvent.press(await screen.findByRole('checkbox', { name: nome }))
      expect(screen.getByRole('checkbox', { name: nome })).toBeChecked()
    }
  })
})
