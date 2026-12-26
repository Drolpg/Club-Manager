// Fábricas e rotas falsas de entradas sem devedor, sobre os falsos do financeiro já existentes.
import type { components } from '@/api/esquema'
import { json, type Responder } from '@/test/apiFalsa'
import { CATEGORIA_MENSALIDADE, PESSOA_BRUNO } from '@/test/financeiroFalso'

export type EntradaFalsa = components['schemas']['Entrada']

export const CATEGORIA_PATROCINIO: components['schemas']['FinanceiroCategoria'] = {
  id: '0190c000-0000-7000-8000-000000000003',
  nome: 'Patrocínio',
  natureza: 'ENTRADA',
  ativa: true,
  criada_em: '2026-11-03T10:00:00Z',
  acoes: [],
}

export function entradaFalsa(parcial: Partial<EntradaFalsa> = {}): EntradaFalsa {
  return {
    id: '0190f000-0000-7000-8000-000000000001',
    tipo: 'NORMAL',
    categoria_id: CATEGORIA_MENSALIDADE.id,
    categoria_nome: CATEGORIA_MENSALIDADE.nome,
    saida_id: null,
    valor: '1500.00',
    data: '2026-12-05',
    origem: 'Rifa de Natal',
    evidencia_texto: 'Planilha da rifa conferida.',
    comprovante_disponivel: false,
    comprovante_nome: '',
    registrada_por: PESSOA_BRUNO,
    situacao: 'EM_VALIDACAO',
    decidido_por: null,
    motivo_texto: '',
    decisao_texto: '',
    registrada_em: '2026-12-05T10:00:00Z',
    decidido_em: null,
    estorno: null,
    acoes: [],
    ...parcial,
  }
}

export function paginaDeEntradas(itens: EntradaFalsa[], tem_mais = false): Responder {
  return () => json(200, { itens, tem_mais })
}

export function resumoDeEntradas(total = '0.00', quantidade = 0): Responder {
  return () => json(200, { total, quantidade })
}

/** Rotas de lista e resumo de entradas; as de detalhe são acrescentadas por cada teste. */
export function rotasDeEntradas(
  itens: EntradaFalsa[] = [],
  extras: Record<string, Responder> = {},
): Record<string, Responder> {
  return {
    'GET /api/v1/financeiro/entradas/': paginaDeEntradas(itens),
    'GET /api/v1/financeiro/entradas/resumo/': resumoDeEntradas(),
    'GET /api/v1/financeiro/categorias/': () => json(200, [CATEGORIA_MENSALIDADE, CATEGORIA_PATROCINIO]),
    ...extras,
  }
}

/** Rotas de detalhe e histórico de uma entrada. */
export function rotasDoDetalheDaEntrada(
  entrada: EntradaFalsa,
  historico: unknown[] = [],
): Record<string, Responder> {
  return {
    [`GET /api/v1/financeiro/entradas/${entrada.id}/`]: () => json(200, entrada),
    [`GET /api/v1/financeiro/entradas/${entrada.id}/historico/`]: () => json(200, historico),
  }
}

export type RecorrenciaFalsa = components['schemas']['Recorrencia']
export type SuspensaoFalsa = components['schemas']['Suspensao']

export function recorrenciaFalsa(parcial: Partial<RecorrenciaFalsa> = {}): RecorrenciaFalsa {
  return {
    id: '0190f100-0000-7000-8000-000000000001',
    devedor: PESSOA_BRUNO,
    categoria_id: CATEGORIA_MENSALIDADE.id,
    categoria_nome: CATEGORIA_MENSALIDADE.nome,
    descricao: 'Mensalidade do clube',
    valor: '150.50',
    periodicidade: 'MENSAL',
    dia_vencimento: 10,
    mes_vencimento: null,
    antecedencia_dias: 5,
    limite_de_inadimplencia: 30,
    chave_pix_id: '0190d000-0000-7000-8000-000000000001',
    ativa: true,
    a_partir_de: '2026-12-01',
    criada_em: '2026-12-01T10:00:00Z',
    acoes: [],
    ...parcial,
  }
}

export function suspensaoFalsa(parcial: Partial<SuspensaoFalsa> = {}): SuspensaoFalsa {
  return {
    id: '0190f200-0000-7000-8000-000000000001',
    diretor: PESSOA_BRUNO,
    recorrencia_id: null,
    inicio: '2026-12-01',
    fim: null,
    justificativa: 'Afastamento por viagem.',
    situacao: 'VIGENTE',
    criada_em: '2026-12-01T10:00:00Z',
    encerrada_em: null,
    acoes: [],
    ...parcial,
  }
}
