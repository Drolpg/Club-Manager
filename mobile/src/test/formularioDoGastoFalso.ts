// Referências, respostas e rotas falsas do formulário do gasto, com datas fixas, sobre os falsos do
// financeiro, das saídas e das aprovações.
import { json, type Responder } from '@/test/apiFalsa'
import { CONTEUDO_DO_GASTO, detalhe, versao } from '@/test/aprovacoesFalsas'
import { PESSOA_ANA, PESSOA_BRUNO, PESSOA_CARLA } from '@/test/financeiroFalso'
import { CATEGORIA_TRANSPORTE, SETOR_FUTEBOL } from '@/test/saidasELancamentosFalso'

export const CATEGORIA_MATERIAL = { id: '0190d000-0000-7000-8000-0000000000c3', nome: 'Material esportivo' }
export const SETOR_BASE = { id: '0190d000-0000-7000-8000-0000000000e2', nome: 'Categorias de base' }
export const SOLICITACAO_CRIADA = '0190d000-0000-7000-8000-0000000005b1'
export const COTACAO_ACEITA = '0190d000-0000-7000-8000-0000000000f7'

export const REFERENCIAS = 'GET /api/v1/financeiro/referencias-gastos/'
export const COTACOES = 'POST /api/v1/financeiro/cotacoes/'
export const GASTOS = 'POST /api/v1/financeiro/gastos/'
export const DETALHE_DA_CRIADA = `GET /api/v1/aprovacoes/solicitacoes/${SOLICITACAO_CRIADA}/`

export function referenciasDoGasto(parcial: Record<string, unknown> = {}) {
  return {
    categorias_saida: [CATEGORIA_TRANSPORTE, CATEGORIA_MATERIAL],
    categorias_entrada: [],
    setores: [SETOR_FUTEBOL, SETOR_BASE],
    aprovadores_gastos: [PESSOA_CARLA],
    diretores_ativos: [PESSOA_ANA, PESSOA_BRUNO],
    precisa_indicar_aprovador: false,
    aprovadores_elegiveis: [],
    ...parcial,
  }
}

export function cotacaoAceita(parcial: Record<string, unknown> = {}) {
  return {
    id: COTACAO_ACEITA,
    nome: 'orcamento.jpg',
    mime: 'image/jpeg',
    tamanho: 27000,
    criada_em: '2026-12-01T13:00:00Z',
    ...parcial,
  }
}

export function solicitacaoCriada(parcial: Record<string, unknown> = {}) {
  return {
    id: SOLICITACAO_CRIADA,
    tipo: 'financeiro.gasto',
    situacao: 'EM_ANALISE',
    solicitante_id: PESSOA_ANA.id,
    aprovador_indicado_id: null,
    versao_atual: 1,
    valor: '150.00',
    resumo: 'Bolas de treino',
    conteudo: CONTEUDO_DO_GASTO,
    ...parcial,
  }
}

/** O detalhe da solicitação criada, com o total que a API calculou. */
export function detalheDaCriada(parcial: Record<string, unknown> = {}) {
  return detalhe({
    id: SOLICITACAO_CRIADA,
    tipo_nome: 'Solicitação de gasto',
    versoes: [versao({ conteudo: CONTEUDO_DO_GASTO, valor: '150.00', resumo: 'Bolas de treino' })],
    ...parcial,
  })
}

/** Referências, cotação, pedido e o detalhe da solicitação criada. */
export function rotasDoFormulario(extras: Record<string, Responder> = {}): Record<string, Responder> {
  return {
    [REFERENCIAS]: () => json(200, referenciasDoGasto()),
    [COTACOES]: () => json(201, cotacaoAceita()),
    [GASTOS]: () => json(201, solicitacaoCriada()),
    [DETALHE_DA_CRIADA]: () => json(200, detalheDaCriada()),
    [`GET /api/v1/aprovacoes/solicitacoes/${SOLICITACAO_CRIADA}/historico/`]: () => json(200, []),
    ...extras,
  }
}
