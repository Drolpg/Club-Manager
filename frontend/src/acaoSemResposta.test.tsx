import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from './test/abrir'
import { erro, simularApi } from './test/api'
import {
  AGORA,
  BIA,
  COMO_ADMIN,
  MENSALIDADE,
  REFERENCIAS_DE_GASTOS,
  detalheDaCobranca,
  detalheDaSaida,
  evento,
} from './test/dados'
import { segurar } from './test/segurar'

// RF-036, RF-063, RF-072, RF-081, RF-086, RF-093: a ação sem chave de envio que caiu pode ter sido feita.
// A tela diz isso, busca a situação atual e guarda o que a pessoa digitou. O 5xx e a resposta do proxy contam
// como queda: nenhum dos dois prova que a ação não foi feita.

const SEM_RESPOSTA =
  'O servidor não respondeu, e a ação pode ter sido feita. Veja a situação atual antes de repetir.'
const COM_CHAVE =
  'O servidor não respondeu. Pode tentar de novo: se o envio já tiver sido gravado, ele não se repete.'
const NAO_VALE_MAIS =
  'Este pedido mudou depois que você o abriu, e esta ação não vale mais. Veja a situação atual.'
const DIGITADO = 'Conferido no extrato'

const cair = () => {
  throw new TypeError('Failed to fetch')
}

function solicitacao(extra: Record<string, unknown> = {}) {
  return {
    id: 's-1',
    tipo: 'teste.pedido',
    tipo_nome: 'Pedido de teste',
    tem_valor: false,
    situacao: 'EM_ANALISE',
    solicitante: BIA,
    aprovador_indicado: null,
    numero_da_versao_atual: 1,
    criada_em: AGORA,
    atualizada_em: AGORA,
    versoes: [
      {
        numero: 1,
        conteudo: { pedido: 1 },
        valor: null,
        resumo: 'Pedido da versão 1',
        autor: BIA,
        justificativa: '',
        criada_em: AGORA,
        decisao: null,
      },
    ],
    acoes: ['aprovar'],
    ...extra,
  }
}

function entrada(extra: Record<string, unknown> = {}) {
  return {
    id: 'ent-1',
    tipo: 'SEM_DEVEDOR',
    categoria_id: 'cat-1',
    categoria_nome: 'Mensalidade',
    valor: '750.00',
    data: '2026-11-12',
    origem: 'Rifa do jogo',
    evidencia_texto: '',
    comprovante_disponivel: false,
    comprovante_nome: '',
    situacao: 'EM_VALIDACAO',
    registrada_por: BIA,
    registrada_em: AGORA,
    decisao: null,
    saida_id: null,
    estorno: null,
    acoes: ['validar', 'rejeitar'],
    ...extra,
  }
}

interface Caso {
  nome: string
  caminho: string
  detalhe: string
  envio: string
  antes: unknown
  depois: unknown
  rotas?: Record<string, unknown>
  /** O botão que abre o formulário, quando ele não está sempre na tela. */
  acao?: string
  formulario: string
  confirmar: string
  campo: string
  situacao: string
}

const SOLICITACAO: Caso = {
  nome: 'aprovar a solicitação',
  caminho: '/solicitacoes/s-1',
  detalhe: '/aprovacoes/solicitacoes/s-1/',
  envio: '/aprovacoes/solicitacoes/s-1/aprovar/',
  antes: solicitacao(),
  depois: solicitacao({ situacao: 'APROVADA' }),
  rotas: {
    'GET /aprovacoes/solicitacoes/s-1/historico/': [],
    'GET /aprovacoes/motivos/?tipo_de_decisao=solicitacao.aprovar': [],
  },
  acao: 'Aprovar',
  formulario: 'Aprovar',
  confirmar: 'Confirmar',
  campo: 'Texto (opcional)',
  situacao: 'Aprovada',
}

const ENTRADA: Caso = {
  nome: 'validar a entrada',
  caminho: '/entradas',
  detalhe: '/financeiro/entradas/ent-1/',
  envio: '/financeiro/entradas/ent-1/validar/',
  antes: entrada(),
  depois: entrada({ situacao: 'VALIDADA', acoes: ['validar'] }),
  rotas: {
    'GET /financeiro/categorias/?natureza=ENTRADA': [MENSALIDADE],
    'GET /financeiro/entradas/resumo/': { total: '0.00', quantidade: 0 },
    'GET /financeiro/entradas/?limite=20': { itens: [entrada()], tem_mais: false },
    'GET /aprovacoes/motivos/?tipo_de_decisao=financeiro.entrada_validar': [],
  },
  acao: 'Validar',
  formulario: 'Validar entrada',
  confirmar: 'Confirmar',
  campo: 'Texto (opcional)',
  situacao: 'Validada',
}

const EVENTO: Caso = {
  nome: 'cancelar o evento',
  caminho: '/eventos/ev-1',
  detalhe: '/eventos/ev-1/',
  envio: '/eventos/ev-1/cancelar/',
  antes: evento({ acoes: ['cancelar'] }),
  depois: evento({ situacao: 'CANCELADO', acoes: ['cancelar'] }),
  rotas: {
    'GET /eventos/ev-1/historico/': [],
    'GET /aprovacoes/solicitacoes/sol-1/': solicitacao({ id: 'sol-1' }),
  },
  formulario: 'Cancelar evento',
  confirmar: 'Cancelar evento',
  campo: 'Motivo do cancelamento',
  situacao: 'Cancelado',
}

const ORCAMENTO: Caso = {
  ...EVENTO,
  nome: 'abrir o orçamento do evento',
  envio: '/eventos/ev-1/orcamento/',
  antes: evento(),
  depois: evento({ situacao: 'PUBLICADO' }),
  rotas: { ...EVENTO.rotas, 'GET /financeiro/referencias-gastos/': REFERENCIAS_DE_GASTOS },
  formulario: 'Abrir orçamento',
  confirmar: 'Abrir orçamento',
  campo: 'Descrição do item 1',
  situacao: 'Publicado',
}

const CASOS: Caso[] = [
  SOLICITACAO,
  {
    nome: 'isentar a cobrança',
    caminho: '/cobrancas/c-1',
    detalhe: '/financeiro/cobrancas/c-1/',
    envio: '/financeiro/cobrancas/c-1/isentar/',
    antes: detalheDaCobranca('c-1', { acoes: ['isentar'] }),
    depois: detalheDaCobranca('c-1', { situacao: 'ISENTA', acoes: ['isentar'] }),
    rotas: { 'GET /financeiro/cobrancas/c-1/historico/': [] },
    acao: 'Isentar',
    formulario: 'Isentar',
    confirmar: 'Confirmar',
    campo: 'Justificativa',
    situacao: 'Isenta',
  },
  {
    nome: 'liquidar a saída',
    caminho: '/saidas/s-1',
    detalhe: '/financeiro/saidas/s-1/',
    envio: '/financeiro/saidas/s-1/liquidar/',
    antes: detalheDaSaida('s-1', { situacao: 'EM_CONFERENCIA', acoes: ['liquidar'] }),
    depois: detalheDaSaida('s-1', { situacao: 'LIQUIDADA', acoes: ['liquidar'] }),
    rotas: { 'GET /financeiro/saidas/s-1/historico/': [] },
    acao: 'Liquidar',
    formulario: 'Liquidar',
    confirmar: 'Confirmar',
    campo: 'Justificativa (obrigatória se houver excesso sem reembolso)',
    situacao: 'Liquidada',
  },
  ENTRADA,
  EVENTO,
  ORCAMENTO,
]

const formulario = (caso: Caso) => screen.getByRole('form', { name: caso.formulario })
const confirmar = (caso: Caso) => within(formulario(caso)).getByRole('button', { name: caso.confirmar })

/** Preenche e confirma. A partir do envio, o detalhe passa a ser o `depois`. */
async function enviar(
  caso: Caso,
  resposta: () => unknown = cair,
  detalheDepois = () => caso.depois,
  presa = false,
) {
  let enviado = false
  const chamadas = simularApi({
    ...COMO_ADMIN,
    ...caso.rotas,
    [`GET ${caso.detalhe}`]: () => (enviado ? detalheDepois() : caso.antes),
    [`POST ${caso.envio}`]: () => {
      enviado = true
      return resposta()
    },
  })
  const { soltar } = segurar(`POST ${caso.envio}`, presa ? 1 : 0)
  const user = userEvent.setup()
  abrir(caso.caminho)
  if (caso.acao) await user.click(await screen.findByRole('button', { name: caso.acao }))
  await screen.findByRole('form', { name: caso.formulario })
  await user.type(within(formulario(caso)).getByLabelText(caso.campo), DIGITADO)
  const consultas = () => chamadas.filter((c) => c.metodo === 'GET' && c.caminho === caso.detalhe).length
  const antes = consultas()
  await user.click(confirmar(caso))
  await waitFor(() => expect(chamadas.some((c) => c.caminho === caso.envio)).toBe(true))
  return { user, soltar, novasConsultas: () => consultas() - antes }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ação sem chave que ficou sem resposta, com o formulário aberto', () => {
  it.each(CASOS)('$nome: avisa, mostra a situação atual e guarda o texto', async (caso) => {
    const { novasConsultas } = await enviar(caso)

    expect(await within(formulario(caso)).findByText(SEM_RESPOSTA)).toHaveAttribute('role', 'alert')
    // O filtro da lista de entradas também tem o nome da situação.
    expect(await screen.findByText(caso.situacao, { ignore: 'option' })).toBeInTheDocument()
    expect(novasConsultas()).toBe(1)
    expect(within(formulario(caso)).getByLabelText(caso.campo)).toHaveValue(DIGITADO)
    expect(confirmar(caso)).toBeEnabled()
    expect(screen.getAllByRole('alert')).toHaveLength(1)
  })

  it.each(CASOS)('$nome: sem o detalhe novo, a mensagem e o texto continuam', async (caso) => {
    const { novasConsultas } = await enviar(caso, cair, cair)

    await waitFor(() => expect(novasConsultas()).toBe(1))
    expect(await within(formulario(caso)).findByText(SEM_RESPOSTA)).toBeInTheDocument()
    expect(within(formulario(caso)).getByLabelText(caso.campo)).toHaveValue(DIGITADO)
  })

  it.each(CASOS)('$nome: a recusa da API continua com o texto dela', async (caso) => {
    await enviar(caso, () => erro(403, 'PERMISSION_DENIED'))

    expect(await screen.findByText('Você não tem permissão para fazer isso.')).toBeInTheDocument()
    expect(screen.queryByText(SEM_RESPOSTA)).not.toBeInTheDocument()
  })
})

const SEM_PROVA: [string, unknown][] = [
  ['500 com envelope', erro(500, 'INTERNAL_ERROR')],
  ['502 sem envelope', [502, '<html>Bad Gateway</html>']],
  ['504 sem envelope', [504, {}]],
  ['403 sem envelope', [403, {}]],
]
const RECUSAS: [number, string][] = [
  [400, 'RECUSA_DE_TESTE'],
  [403, 'RECUSA_DE_TESTE'],
  [409, 'RECUSA_DE_TESTE'],
  [422, 'RECUSA_DE_TESTE'],
]

describe('resposta que não prova que a ação falhou', () => {
  const casos = CASOS.flatMap((caso) => SEM_PROVA.map(([falha, resposta]) => ({ ...caso, falha, resposta })))

  it.each(casos)('$nome, $falha: vale como queda', async ({ resposta, ...caso }) => {
    const { novasConsultas } = await enviar(caso, () => resposta)

    expect(await within(formulario(caso)).findByText(SEM_RESPOSTA)).toHaveAttribute('role', 'alert')
    expect(await screen.findByText(caso.situacao, { ignore: 'option' })).toBeInTheDocument()
    expect(novasConsultas()).toBe(1)
    expect(within(formulario(caso)).getByLabelText(caso.campo)).toHaveValue(DIGITADO)
    expect(confirmar(caso)).toBeEnabled()
    expect(screen.getAllByRole('alert')).toHaveLength(1)
  })

  // Os formulários do evento não se fecham.
  const comFechar = casos.filter((caso) => caso.acao)

  it.each(comFechar)('$nome, $falha, formulário fechado: busca a situação', async ({ resposta, ...caso }) => {
    const { user, novasConsultas, soltar } = await enviar(caso, () => resposta, undefined, true)
    await user.click(within(formulario(caso)).getByRole('button', { name: 'Fechar' }))
    soltar()

    expect(await screen.findByText(caso.situacao, { ignore: 'option' })).toBeInTheDocument()
    expect(novasConsultas()).toBe(1)
  })
})

describe('recusa da API', () => {
  const casos = CASOS.flatMap((caso) => RECUSAS.map(([status, codigo]) => ({ ...caso, status, codigo })))

  it.each(casos)('$nome, $status: o texto da API, como antes', async ({ status, codigo, ...caso }) => {
    await enviar(caso, () => erro(status, codigo))

    expect(await within(formulario(caso)).findByText('mensagem da API')).toBeInTheDocument()
    expect(screen.queryByText(SEM_RESPOSTA)).not.toBeInTheDocument()
  })
})

describe('a ação foi feita, e a situação nova não a oferece mais', () => {
  it.each([
    { ...SOLICITACAO, depois: solicitacao({ situacao: 'APROVADA', acoes: [] }) },
    { ...CASOS[1], depois: detalheDaCobranca('c-1', { situacao: 'ISENTA', acoes: ['estornar'] }) },
    { ...CASOS[2], depois: detalheDaSaida('s-1', { situacao: 'LIQUIDADA', acoes: ['estornar'] }) },
    { ...ENTRADA, depois: entrada({ situacao: 'VALIDADA', acoes: ['estornar'] }) },
    { ...EVENTO, depois: evento({ situacao: 'CANCELADO', acoes: [] }) },
    { ...ORCAMENTO, depois: evento({ situacao: 'PUBLICADO', acoes: [] }) },
  ])('$nome: o formulário sai, e a mensagem fica', async (caso) => {
    const { novasConsultas } = await enviar(caso)

    await waitFor(() => expect(screen.queryByRole('form', { name: caso.formulario })).not.toBeInTheDocument())
    expect(screen.getByRole('alert')).toHaveTextContent(SEM_RESPOSTA)
    expect(screen.getByText(caso.situacao, { ignore: 'option' })).toBeInTheDocument()
    expect(novasConsultas()).toBe(1)
  })

  it.each([
    {
      ...CASOS[1],
      depois: detalheDaCobranca('c-1', { situacao: 'PAGA', acoes: ['estornar'] }),
      oQue: 'Esta cobrança',
    },
    { ...CASOS[2], depois: detalheDaSaida('s-1', { situacao: 'ESTORNADA', acoes: [] }), oQue: 'Esta saída' },
  ])('$nome: recusada porque a situação mudou, o formulário sai e diz isso', async ({ oQue, ...caso }) => {
    await enviar(caso, () => erro(409, 'RECUSA_DE_TESTE'))

    await waitFor(() => expect(screen.queryByRole('form', { name: caso.formulario })).not.toBeInTheDocument())
    expect(screen.getByRole('alert')).toHaveTextContent(
      `${oQue} mudou depois que você a abriu, e esta ação não vale mais. Veja a situação atual.`,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('aprovar: recusada na nova tentativa, volta a dizer que a ação não vale mais', async () => {
    let tentativas = 0
    const { user } = await enviar(
      SOLICITACAO,
      () => (++tentativas === 1 ? cair() : erro(422, 'TRANSICAO_INVALIDA')),
      () => (tentativas === 1 ? SOLICITACAO.antes : solicitacao({ situacao: 'APROVADA', acoes: [] })),
    )
    await within(formulario(SOLICITACAO)).findByText(SEM_RESPOSTA)
    await waitFor(() => expect(confirmar(SOLICITACAO)).toBeEnabled())

    await user.click(confirmar(SOLICITACAO))

    expect(await screen.findByText(NAO_VALE_MAIS)).toBeInTheDocument()
    expect(screen.queryByText(SEM_RESPOSTA)).not.toBeInTheDocument()
  })
})

describe('ação com chave que ficou sem resposta', () => {
  const DEVOLUCAO: Caso = {
    nome: 'devolver a sobra',
    caminho: '/saidas/s-1',
    detalhe: '/financeiro/saidas/s-1/',
    envio: '/financeiro/saidas/s-1/devolucoes/',
    antes: detalheDaSaida('s-1', { acoes: ['devolver_sobra'] }),
    depois: detalheDaSaida('s-1', { situacao: 'EM_CONFERENCIA' }),
    rotas: { 'GET /financeiro/saidas/s-1/historico/': [] },
    acao: 'Devolver sobra',
    formulario: 'Devolver sobra',
    confirmar: 'Confirmar',
    campo: 'Explicação por escrito',
    situacao: 'Em conferência',
  }

  it('devolver a sobra: a mensagem de sempre, sem buscar o detalhe', async () => {
    const { novasConsultas } = await enviar(DEVOLUCAO)

    expect(await screen.findByRole('alert')).toHaveTextContent(COM_CHAVE)
    expect(novasConsultas()).toBe(0)
  })

  it.each([
    ['500 com envelope', erro(500, 'INTERNAL_ERROR'), 'mensagem da API'],
    ['504 sem envelope', [504, {}], 'A API devolveu uma resposta inesperada.'],
  ])('devolver a sobra, %s: como antes, porque repetir é seguro', async (_falha, resposta, texto) => {
    const { novasConsultas } = await enviar(DEVOLUCAO, () => resposta)

    expect(await screen.findByRole('alert')).toHaveTextContent(texto)
    expect(novasConsultas()).toBe(0)
  })
})
