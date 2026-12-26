// Apoio dos testes de tela das aprovações: a API falsa com o usuário dentro e as respostas das listas.
import { fireEvent, screen } from '@testing-library/react-native'

import { apiFalsa, json, semConteudo, sessaoAtual, USUARIO_A, type Responder } from './apiFalsa'
import { abrirApp } from './app'
import { marcaDoClube } from './marcaFalsa'

export const ACOES = 'GET /api/v1/aprovacoes/acoes/'
export const FILA = 'GET /api/v1/aprovacoes/fila/'
export const LISTA = 'GET /api/v1/aprovacoes/solicitacoes/'
export const TIPOS = 'GET /api/v1/aprovacoes/tipos/'

let sequencia = 0

export function itemDaLista(dados: Record<string, unknown> = {}) {
  sequencia += 1
  const id = `0190a0b0-0000-7000-8000-${String(sequencia).padStart(12, '0')}`
  return {
    id,
    tipo: 'teste.pedido',
    tipo_nome: 'Pedido de teste',
    situacao: 'EM_ANALISE',
    solicitante: { id: '0190a0b0-0000-7000-8000-0000000000b2', nome: 'Bruno Solicitante' },
    resumo: `Pedido ${sequencia}`,
    valor: '150.00',
    numero_da_versao_atual: 1,
    aguardando_desde: '2026-12-01T13:00:00Z',
    criada_em: '2026-12-01T13:00:00Z',
    atualizada_em: '2026-12-02T13:00:00Z',
    ...dados,
  }
}

// O usuário dos testes não tem cargo nem papel de admin: a aba depende só das ações gerais da API.
export function apiDasAprovacoes(extras: Record<string, Responder> = {}) {
  return apiFalsa({
    'GET /api/v1/marca/': marcaDoClube(),
    'GET /api/v1/acesso/configuracao/': () => json(200, { google_client_id: null }),
    'GET /api/v1/acesso/app/sessao/': sessaoAtual({ ...USUARIO_A, admin: false, tem_cargo: false }),
    'DELETE /api/v1/acesso/app/sessao/': semConteudo,
    'GET /api/v1/notificacoes/resumo/': () => json(200, { nao_lidas: 0, mais_recente_id: null }),
    [ACOES]: () => json(200, { acoes: ['ver_solicitacoes'] }),
    [FILA]: () => json(200, []),
    [LISTA]: () => json(200, { itens: [], tem_mais: false }),
    [TIPOS]: () => json(200, [{ codigo: 'teste.pedido', nome: 'Pedido de teste', tem_valor: true }]),
    ...extras,
  })
}

export async function abrirAprovacoes(api: ReturnType<typeof apiFalsa>) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await fireEvent.press(await screen.findByRole('tab', { name: 'Aprovações' }))
}

export function pedidosDe(api: ReturnType<typeof apiFalsa>, rota: string) {
  return api.pedidos.filter((pedido) => pedido.rota === rota)
}

/** Os parâmetros de consulta de cada pedido a um caminho, na ordem em que foram feitos. */
export function consultasDe(api: ReturnType<typeof apiFalsa>, caminho: string): URLSearchParams[] {
  return api.fetch.mock.calls
    .map(([pedido]) => new URL(pedido.url))
    .filter((url) => url.pathname === caminho)
    .map((url) => url.searchParams)
}

export const CAIXA = 'GET /api/v1/financeiro/caixa/'
export const COTACAO = 'GET /api/v1/financeiro/cotacoes/0190a0b0-0000-7000-8000-00000000c003/'
export const MOTIVOS = 'GET /api/v1/aprovacoes/motivos/'
export const ID_DA_SOLICITACAO = '0190a0b0-0000-7000-8000-0000000005a1'
export const DETALHE = `GET /api/v1/aprovacoes/solicitacoes/${ID_DA_SOLICITACAO}/`
export const HISTORICO = `GET /api/v1/aprovacoes/solicitacoes/${ID_DA_SOLICITACAO}/historico/`

export function comando(acao: string) {
  return `POST /api/v1/aprovacoes/solicitacoes/${ID_DA_SOLICITACAO}/${acao}/`
}

export const PESSOA_SOLICITANTE = { id: '0190a0b0-0000-7000-8000-0000000000b2', nome: 'Bruno Solicitante' }
export const PESSOA_APROVADORA = { id: '0190a0b0-0000-7000-8000-0000000000d4', nome: 'Dora Aprovadora' }

export const CONTEUDO_DO_GASTO = {
  descricao: 'Bolas de treino',
  categoria_id: '0190a0b0-0000-7000-8000-00000000c001',
  categoria_nome: 'Material esportivo',
  setor_id: '0190a0b0-0000-7000-8000-00000000c002',
  setor_nome: 'Futebol',
  itens: [
    { descricao: 'Bola oficial', valor: '100.00' },
    { descricao: 'Bomba de ar', valor: '50.00' },
  ],
  cotacao_id: '0190a0b0-0000-7000-8000-00000000c003',
  cotacao_nome: 'cotacao.pdf',
  saida_origem_id: null,
}

export function versao(dados: Record<string, unknown> = {}) {
  return {
    numero: 1,
    conteudo: { descricao: 'Pedido de teste', valor: '150.00' },
    valor: '150.00',
    resumo: 'Pedido de teste',
    autor: PESSOA_SOLICITANTE,
    justificativa: '',
    criada_em: '2026-12-01T13:00:00Z',
    decisao: null,
    ...dados,
  }
}

export function detalhe(dados: Record<string, unknown> = {}) {
  return {
    id: ID_DA_SOLICITACAO,
    tipo: 'teste.pedido',
    tipo_nome: 'Pedido de teste',
    tem_valor: true,
    situacao: 'EM_ANALISE',
    solicitante: PESSOA_SOLICITANTE,
    aprovador_indicado: null,
    numero_da_versao_atual: 1,
    criada_em: '2026-12-01T13:00:00Z',
    atualizada_em: '2026-12-01T13:00:00Z',
    versoes: [versao()],
    acoes: [],
    ...dados,
  }
}

/** A API falsa com a fila trazendo a solicitação do detalhe, para abri-la pelo toque. */
export function apiDoDetalhe(
  dadosDoDetalhe: Record<string, unknown> = {},
  extras: Record<string, Responder> = {},
) {
  const atual = detalhe(dadosDoDetalhe)
  return apiDasAprovacoes({
    [FILA]: () => json(200, [itemDaLista({ id: ID_DA_SOLICITACAO, resumo: 'Abrir esta' })]),
    [DETALHE]: () => json(200, atual),
    [HISTORICO]: () => json(200, []),
    [CAIXA]: () =>
      json(200, {
        total_entradas_validadas: '5000.00',
        total_saidas_liquidadas: '1200.00',
        total_comprometido: '300.00',
      }),
    ...extras,
  })
}

export async function abrirDetalhe(api: ReturnType<typeof apiFalsa>) {
  await abrirAprovacoes(api)
  await fireEvent.press(await screen.findByText('Abrir esta'))
}
