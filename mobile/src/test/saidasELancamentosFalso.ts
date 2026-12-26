// Fábricas e rotas falsas de saídas, estornos e lançamentos, com datas fixas, sobre os falsos do financeiro.
import type { components } from '@/api/esquema'
import { json, type Responder } from '@/test/apiFalsa'
import { PESSOA_ANA, PESSOA_BRUNO, PESSOA_CARLA } from '@/test/financeiroFalso'

type Esquemas = components['schemas']
export type SaidaFalsa = Esquemas['SaidaItem']
export type DetalheDaSaidaFalso = Esquemas['SaidaDetalhe']
export type LancamentoFalso = Esquemas['Lancamento']
export type EstornoFalso = Esquemas['EstornoItem']

export const SAIDA_ID = '0190d000-0000-7000-8000-000000000001'
export const SOLICITACAO_DA_SAIDA = '0190d000-0000-7000-8000-0000000000a1'
export const CATEGORIA_TRANSPORTE = { id: '0190d000-0000-7000-8000-0000000000c1', nome: 'Transporte' }
export const SETOR_FUTEBOL = { id: '0190d000-0000-7000-8000-0000000000e1', nome: 'Futebol' }

export function saidaFalsa(parcial: Partial<SaidaFalsa> = {}): SaidaFalsa {
  return {
    id: SAIDA_ID,
    solicitacao_id: SOLICITACAO_DA_SAIDA,
    versao_aprovada: 1,
    solicitante: PESSOA_ANA,
    categoria_id: CATEGORIA_TRANSPORTE.id,
    categoria_nome: CATEGORIA_TRANSPORTE.nome,
    setor_id: SETOR_FUTEBOL.id,
    setor_nome: SETOR_FUTEBOL.nome,
    evento_id: null,
    descricao: 'Fretamento do ônibus',
    valor_aprovado: '300.00',
    valor_aprovado_total: '300.00',
    total_enviado: '0.00',
    total_gasto: null,
    total_devolvido_validado: '0.00',
    total_devolvido_pendente: '0.00',
    valor_nao_reembolsado: '0.00',
    situacao: 'AGUARDANDO_ENVIO',
    em_atraso: false,
    tem_complemento_aprovado_para_enviar: false,
    tem_complemento_em_andamento: false,
    primeiro_envio_em: null,
    criada_em: '2026-11-20T10:00:00Z',
    atualizada_em: '2026-11-20T10:00:00Z',
    ...parcial,
  }
}

export function detalheDaSaidaFalso(parcial: Partial<DetalheDaSaidaFalso> = {}): DetalheDaSaidaFalso {
  return {
    ...saidaFalsa(),
    itens: [{ descricao: 'Ida e volta', valor: '300.00' }],
    liquidacao_justificativa: '',
    liquidada_por: null,
    liquidada_em: null,
    cancelada_em: null,
    cotacao: null,
    envios: [],
    prestacoes: [],
    devolucoes: [],
    complementos: [],
    complemento_a_enviar: null,
    estorno: null,
    acoes: [],
    ...parcial,
  }
}

export function envioFalso(parcial: Partial<Esquemas['EnvioSaida']> = {}): Esquemas['EnvioSaida'] {
  return {
    id: '0190d000-0000-7000-8000-000000000011',
    valor: '300.00',
    complemento_id: null,
    enviado_por: PESSOA_BRUNO,
    enviado_em: '2026-11-21T09:00:00Z',
    comprovante_disponivel: true,
    comprovante_nome: 'ted.pdf',
    ...parcial,
  }
}

export function prestacaoFalsa(
  parcial: Partial<Esquemas['PrestacaoSaida']> = {},
): Esquemas['PrestacaoSaida'] {
  return {
    id: '0190d000-0000-7000-8000-000000000021',
    valor: '250.00',
    descricao: 'Nota do fretamento',
    registrada_por: PESSOA_ANA,
    registrada_em: '2026-11-22T09:00:00Z',
    situacao: 'VIGENTE',
    comprovante_disponivel: true,
    comprovante_nome: 'nota.pdf',
    devolvida_por: null,
    motivo_devolucao_texto: '',
    texto_devolucao: '',
    devolvida_em: null,
    ...parcial,
  }
}

export function devolucaoFalsa(
  parcial: Partial<Esquemas['DevolucaoSaida']> = {},
): Esquemas['DevolucaoSaida'] {
  return {
    id: '0190d000-0000-7000-8000-000000000031',
    valor: '50.00',
    data: '2026-11-23',
    origem: 'Devolução de sobra',
    evidencia_texto: 'Pix devolvido',
    situacao: 'EM_VALIDACAO',
    registrada_por: PESSOA_ANA,
    registrada_em: '2026-11-23T09:00:00Z',
    decidido_por: null,
    motivo_texto: '',
    decisao_texto: '',
    decidido_em: null,
    comprovante_disponivel: false,
    comprovante_nome: '',
    ...parcial,
  }
}

export function complementoFalso(
  parcial: Partial<Esquemas['ComplementoSaida']> = {},
): Esquemas['ComplementoSaida'] {
  return {
    id: '0190d000-0000-7000-8000-000000000041',
    solicitacao_id: '0190d000-0000-7000-8000-0000000000a2',
    valor: '30.00',
    situacao: 'APROVADO',
    aprovado_em: '2026-11-24T09:00:00Z',
    decidido_em: '2026-11-24T09:00:00Z',
    criado_em: '2026-11-23T12:00:00Z',
    envio_id: null,
    ...parcial,
  }
}

export function paginaDeSaidas(itens: SaidaFalsa[], tem_mais = false): Responder {
  return () => json(200, { itens, tem_mais })
}

export const CAIXA_DA_GESTAO = {
  total_entradas_validadas: '5000.00',
  total_saidas_liquidadas: '1200.00',
  total_comprometido: '300.00',
}

export const REFERENCIAS_DE_GASTOS = {
  categorias_saida: [CATEGORIA_TRANSPORTE],
  categorias_entrada: [],
  setores: [SETOR_FUTEBOL],
  aprovadores_gastos: [PESSOA_CARLA],
  diretores_ativos: [PESSOA_ANA, PESSOA_BRUNO],
}

export function lancamentoFalso(parcial: Partial<LancamentoFalso> = {}): LancamentoFalso {
  return {
    tipo: 'SAIDA',
    subtipo: null,
    id: SAIDA_ID,
    data_referencia: '2026-11-20',
    descricao: 'Fretamento do ônibus',
    categoria: CATEGORIA_TRANSPORTE,
    contraparte: PESSOA_ANA.nome,
    valor: '300.00',
    valor_realizado: null,
    estado: 'EM_ABERTO',
    situacao: 'AGUARDANDO_ENVIO',
    realizado_em: null,
    original: null,
    ...parcial,
  }
}

export function estornoFalso(parcial: Partial<EstornoFalso> = {}): EstornoFalso {
  return {
    id: '0190d000-0000-7000-8000-000000000051',
    alvo_tipo: 'SAIDA',
    alvo_id: SAIDA_ID,
    valor: '80.00',
    motivo_id: '0190d000-0000-7000-8000-0000000000f1',
    motivo_texto: 'Lançado em duplicidade',
    justificativa: 'O gasto foi pago duas vezes.',
    registrado_por: PESSOA_BRUNO,
    registrado_em: '2026-11-25T09:00:00Z',
    ...parcial,
  }
}

/** Lista, caixa e referências das saídas, e a lista de lançamentos; o detalhe é acrescentado por teste. */
export function rotasDeSaidas(
  itens: SaidaFalsa[] = [],
  extras: Record<string, Responder> = {},
): Record<string, Responder> {
  return {
    'GET /api/v1/financeiro/saidas/': paginaDeSaidas(itens),
    'GET /api/v1/financeiro/caixa/': () => json(200, CAIXA_DA_GESTAO),
    'GET /api/v1/financeiro/referencias-gastos/': () => json(200, REFERENCIAS_DE_GASTOS),
    'GET /api/v1/financeiro/lancamentos/': () => json(200, { itens: [], tem_mais: false }),
    'GET /api/v1/financeiro/estornos/': () => json(200, { itens: [], tem_mais: false }),
    ...extras,
  }
}

/** Detalhe e histórico de uma saída. */
export function rotasDoDetalheDaSaida(
  detalhe: DetalheDaSaidaFalso,
  historico: unknown[] = [],
): Record<string, Responder> {
  return {
    [`GET /api/v1/financeiro/saidas/${detalhe.id}/`]: () => json(200, detalhe),
    [`GET /api/v1/financeiro/saidas/${detalhe.id}/historico/`]: () => json(200, historico),
  }
}
