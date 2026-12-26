// O que falha ou dá certo longe de onde a pessoa está: a atualização de uma lista, a página seguinte, o
// histórico, o comentário publicado e a ação de um cartão.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { type Href, router } from 'expo-router'
import { AccessibilityInfo, Alert } from 'react-native'

import { erroDaApi, json, type Responder } from '@/test/apiFalsa'
import { abrirApp } from '@/test/app'
import { abrirAprovacoes, apiDoDetalhe, FILA } from '@/test/aprovacoesFalsas'
import { guardado, limparArmazenamento } from '@/test/armazenamentoFalso'
import {
  apiDoFeed,
  comentarioDoComunicado,
  DETALHE_DO_COMUNICADO,
  detalheDoComunicado,
  ID_DO_COMUNICADO,
  paginaDeComentarios,
} from '@/test/comunicadosFalsos'
import {
  apiDeDocumentos,
  documentoDaLista,
  LISTA_DE_DOCUMENTOS,
  paginaDeDocumentos,
} from '@/test/documentosFalsos'
import {
  entradaFalsa,
  recorrenciaFalsa,
  rotasDeEntradas,
  rotasDoDetalheDaEntrada,
  suspensaoFalsa,
} from '@/test/entradasERecorrenciasFalso'
import { detalheDoEvento, rotasDoDetalheDoEvento, apiDeEventos, ID_DO_EVENTO } from '@/test/eventosFalsos'
import { apiFinanceiroFalsa, detalheDaCobranca, rotasBaseFinanceiro } from '@/test/financeiroFalso'
import { limparNotificacoes } from '@/test/notificacoesFalsas'
import {
  abrirPermissoes,
  apiDasConcessoes,
  concessao,
  CONCESSOES,
  rotaDeRevogar,
} from '@/test/permissoesFalsas'
import { detalheDaSaidaFalso, rotasDoDetalheDaSaida, SAIDA_ID } from '@/test/saidasELancamentosFalso'
import {
  abrirUsuario,
  apiDaAdministracao,
  idDoUsuario,
  listaDeUsuarios,
  rotaDaAcaoNoUsuario,
  usuarioDoAdmin,
  USUARIOS,
} from '@/test/usuariosFalsos'

jest.mock('@/config/ambiente', () => ({
  lerAmbiente: () => ({ endereco: 'http://localhost:8000', desenvolvimento: true }),
}))
jest.mock('expo-secure-store', () => jest.requireActual('@/test/armazenamentoFalso').armazenamentoSeguroFalso)
jest.mock('@/sessao/google', () => jest.requireActual('@/test/googleFalso').googleFalso)
jest.mock('@/notificacoes/sistema', () => jest.requireActual('@/test/notificacoesFalsas').sistemaFalso)

const F = '/api/v1/financeiro'
const FALHA = 'Falha ao carregar.'
const falhar = erroDaApi(500, 'CODIGO_SEM_TEXTO', FALHA)

let anunciar: jest.SpyInstance

beforeEach(() => {
  limparArmazenamento()
  limparNotificacoes()
  guardado.set('cm.token', 'cma_guardado')
  anunciar = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
})

afterEach(() => {
  jest.restoreAllMocks()
})

const ditas = (texto: string) => anunciar.mock.calls.filter(([dito]) => dito === texto).length
const tocar = async (nome: string) => fireEvent.press(await screen.findByRole('button', { name: nome }))

async function abrirEm(api: ReturnType<typeof apiFinanceiroFalsa>, destino: string) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(destino as Href))
}

describe('a lista de entradas', () => {
  const LISTA = `GET ${F}/entradas/`

  async function abrirLista(temMais: boolean) {
    const api = apiFinanceiroFalsa(
      rotasBaseFinanceiro({
        ...rotasDeEntradas([entradaFalsa()]),
        [LISTA]: () => json(200, { itens: [entradaFalsa()], tem_mais: temMais }),
        [`GET ${F}/acoes/`]: () => json(200, { acoes: ['ver_entradas'] }),
      }),
    )
    await abrirEm(api, '/financeiro?opcao=entradas')
    await screen.findByTestId('entradas-lista')
    await screen.findByText(entradaFalsa().origem)
    return api
  }

  it('a atualização que falha avisa, mantém os itens e deixa tentar de novo', async () => {
    const api = await abrirLista(false)
    const boa = api.rotas[LISTA] as Responder
    api.rotas[LISTA] = falhar
    await act(async () => screen.getByTestId('entradas-lista').props.refreshControl.props.onRefresh())

    expect(await screen.findByText(FALHA)).toBeOnTheScreen()
    expect(screen.getByText(entradaFalsa().origem)).toBeOnTheScreen()

    api.rotas[LISTA] = boa
    await tocar('Tentar de novo')
    await waitFor(() => expect(screen.queryByText(FALHA)).toBeNull())
  })

  it('a página que falha avisa junto do botão, depois dos itens', async () => {
    const api = await abrirLista(true)
    api.rotas[LISTA] = falhar
    await fireEvent.press(screen.getByTestId('entradas-carregar-mais'))
    await screen.findByText(FALHA)

    const { origem } = entradaFalsa()
    const naOrdem = screen.getAllByText(new RegExp(`^(${FALHA}|${origem})$`))
    expect(naOrdem.map((item) => item.props.children)).toEqual([origem, FALHA])
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
    expect(screen.getByTestId('entradas-carregar-mais')).toBeOnTheScreen()
  })
})

const COBRANCA = detalheDaCobranca()
const ENTRADA = entradaFalsa()
describe.each<[string, string, string, () => ReturnType<typeof apiFinanceiroFalsa>]>([
  [
    'cobrança',
    `/cobranca/${COBRANCA.id}`,
    'historico-da-cobranca',
    () =>
      apiFinanceiroFalsa(
        rotasBaseFinanceiro({
          [`GET ${F}/cobrancas/${COBRANCA.id}/`]: () => json(200, COBRANCA),
          [`GET ${F}/cobrancas/${COBRANCA.id}/historico/`]: falhar,
        }),
      ),
  ],
  [
    'entrada',
    `/entrada/${ENTRADA.id}`,
    'historico-da-entrada',
    () =>
      apiFinanceiroFalsa(
        rotasBaseFinanceiro({
          ...rotasDoDetalheDaEntrada(ENTRADA),
          [`GET ${F}/entradas/${ENTRADA.id}/historico/`]: falhar,
        }),
      ),
  ],
  [
    'saída',
    `/saida/${SAIDA_ID}`,
    'historico-da-saida',
    () =>
      apiFinanceiroFalsa(
        rotasBaseFinanceiro({
          ...rotasDoDetalheDaSaida(detalheDaSaidaFalso()),
          [`GET ${F}/saidas/${SAIDA_ID}/historico/`]: falhar,
        }),
      ),
  ],
  [
    'evento',
    `/evento/${ID_DO_EVENTO}`,
    'evento-historico',
    () =>
      apiDeEventos(['ver_eventos'], {
        ...rotasDoDetalheDoEvento(detalheDoEvento()),
        [`GET /api/v1/eventos/${ID_DO_EVENTO}/historico/`]: falhar,
      }),
  ],
])('%s', (_nome, destino, testID, api) => {
  it('o histórico que falha diz isso e deixa tentar de novo', async () => {
    await abrirEm(api(), destino)
    const historico = within(await screen.findByTestId(testID))
    expect(historico.getByText(FALHA)).toBeOnTheScreen()
    expect(historico.getByRole('button', { name: 'Tentar de novo' })).toBeOnTheScreen()
  })
})

it('no comunicado novo, "Carregar mais documentos" que falha avisa', async () => {
  const api = apiDeDocumentos(['ver_documentos', 'ver_feed'], {
    [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([documentoDaLista()], true),
  })
  await abrirEm(api, '/comunicado/novo')
  await screen.findByText(documentoDaLista().titulo)
  api.rotas[LISTA_DE_DOCUMENTOS] = falhar
  await tocar('Carregar mais documentos')

  expect(await screen.findByText(FALHA)).toBeOnTheScreen()
  expect(screen.getByText(documentoDaLista().titulo)).toBeOnTheScreen()
})

it('"Arquivados" é uma caixa de marcar', async () => {
  const api = apiDeDocumentos(['ver_documentos'], { [LISTA_DE_DOCUMENTOS]: paginaDeDocumentos([]) })
  await abrirEm(api, '/documentos')
  await fireEvent.press(await screen.findByTestId('documentos-filtros'))

  const arquivados = screen.getByRole('checkbox', { name: 'Arquivados' })
  expect(arquivados).not.toBeChecked()
  await fireEvent.press(arquivados)
  expect(screen.getByRole('checkbox', { name: 'Arquivados' })).toBeChecked()
})

describe('comentários', () => {
  const COMENTARIOS = `/api/v1/comunicacao/comunicados/${ID_DO_COMUNICADO}/comentarios/`

  function api(extras: Record<string, Responder> = {}) {
    return apiDoFeed(['ver_feed'], {
      [DETALHE_DO_COMUNICADO]: () => json(200, detalheDoComunicado({ acoes: ['comentar'] })),
      [`GET ${COMENTARIOS}`]: paginaDeComentarios([comentarioDoComunicado()], true),
      [`POST ${COMENTARIOS}`]: () => json(201, comentarioDoComunicado({ texto: 'Estarei lá' })),
      ...extras,
    })
  }

  it('com mais páginas por carregar, publicar diz que deu certo', async () => {
    const PRONTO = 'Pronto: o comentário foi publicado.'
    await abrirEm(api(), `/comunicado/${ID_DO_COMUNICADO}`)
    await fireEvent.changeText(await screen.findByLabelText('Seu comentário'), 'Estarei lá')
    await tocar('Comentar')

    expect(await screen.findByText(PRONTO)).toBeOnTheScreen()
    expect(ditas(PRONTO)).toBe(1)
  })

  it('a leitura que falha deixa tentar de novo', async () => {
    const falsa = api({ [`GET ${COMENTARIOS}`]: falhar })
    await abrirEm(falsa, `/comunicado/${ID_DO_COMUNICADO}`)
    await screen.findByText(FALHA)
    falsa.rotas[`GET ${COMENTARIOS}`] = paginaDeComentarios([comentarioDoComunicado()])

    await tocar('Tentar de novo')

    expect(await screen.findByText('Confirmo presença.')).toBeOnTheScreen()
    expect(screen.queryByText(FALHA)).toBeNull()
  })
})

const RECORRENCIA = recorrenciaFalsa({ acoes: ['desativar'] })
const SUSPENSAO = suspensaoFalsa({ acoes: ['encerrar'] })
it.each([
  [
    'desativar recorrência',
    'recorrencias',
    `recorrencia-desativar-${RECORRENCIA.id}`,
    `POST ${F}/recorrencias/${RECORRENCIA.id}/desativar/`,
    'Pronto: a recorrência foi atualizada.',
  ],
  [
    'encerrar suspensão',
    'suspensoes',
    `suspensao-encerrar-${SUSPENSAO.id}`,
    `POST ${F}/suspensoes/${SUSPENSAO.id}/encerrar/`,
    'Pronto: a suspensão foi atualizada.',
  ],
])('%s: a confirmação fica fora da rolagem e é dita', async (_nome, opcao, botao, rota, texto) => {
  const api = apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      [`GET ${F}/acoes/`]: () => json(200, { acoes: ['ver_recorrencias', 'ver_suspensoes'] }),
      [`GET ${F}/recorrencias/`]: () => json(200, [RECORRENCIA]),
      [`GET ${F}/suspensoes/`]: () => json(200, [SUSPENSAO]),
      [rota]: () => json(200, {}),
    }),
  )
  await abrirEm(api, `/financeiro?opcao=${opcao}`)
  await fireEvent.press(await screen.findByTestId(botao))
  await fireEvent.press(screen.getByTestId(`${botao}-confirmar`))

  expect(await screen.findByText(texto)).toBeOnTheScreen()
  expect(within(screen.getByTestId(`${opcao}-lista`)).queryByText(texto)).toBeNull()
  expect(ditas(texto)).toBe(1)
})

it('as pendências que não atualizam avisam e continuam na tela', async () => {
  const api = apiDoDetalhe()
  await abrirAprovacoes(api)
  await screen.findByText('Abrir esta')
  api.rotas[FILA] = falhar
  await act(async () => screen.getByTestId('aprovacoes-fila').props.refreshControl.props.onRefresh())

  expect(await screen.findByText(FALHA)).toBeOnTheScreen()
  expect(screen.getByText('Abrir esta')).toBeOnTheScreen()
})

describe('as ações do admin dizem que valeram', () => {
  const SALVA = 'Pronto: a alteração foi salva.'

  beforeEach(() => {
    jest.spyOn(Alert, 'alert').mockImplementation((_titulo, _texto, botoes) => {
      void botoes?.[1]?.onPress?.()
    })
  })

  it('revogar uma permissão', async () => {
    const dada = concessao(1)
    const api = apiDasConcessoes({
      [CONCESSOES]: () => json(200, [dada]),
      [rotaDeRevogar(dada.id)]: () => json(200, dada),
    })
    await abrirPermissoes(api)
    await tocar('Revogar')

    expect(await screen.findByText(SALVA)).toBeOnTheScreen()
    expect(within(screen.getByTestId('permissoes-rolagem')).queryByText(SALVA)).toBeNull()
    expect(ditas(SALVA)).toBe(1)
  })

  it('desativar um usuário', async () => {
    const ativo = usuarioDoAdmin(1, { acoes: ['desativar'] })
    const api = apiDaAdministracao([], {
      [USUARIOS]: listaDeUsuarios(ativo),
      [rotaDaAcaoNoUsuario(idDoUsuario(1), 'desativar')]: () => json(200, { ...ativo, situacao: 'INATIVO' }),
    })
    await abrirUsuario(api, idDoUsuario(1))
    await tocar('Desativar')

    expect(await screen.findByText(SALVA)).toBeOnTheScreen()
    expect(ditas(SALVA)).toBe(1)
  })
})
