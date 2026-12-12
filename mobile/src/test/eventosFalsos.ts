// Fábricas e rotas falsas dos eventos. Datas fixas em dezembro de 2026, no fuso do clube.
import type { components } from '@/api/esquema'

import { json, type Responder } from './apiFalsa'
import { apiFinanceiroFalsa, rotasBaseFinanceiro } from './financeiroFalso'

type EventoDoCalendario = components['schemas']['CalendarioItem']
type EventoDaLista = components['schemas']['EventoItem']

export const ACOES_DE_EVENTOS = 'GET /api/v1/eventos/acoes/'
export const CALENDARIO = 'GET /api/v1/eventos/calendario/'
export const LISTA_DE_EVENTOS = 'GET /api/v1/eventos/'
export const CATEGORIAS_DE_EVENTO = 'GET /api/v1/eventos/categorias/'

export const ID_DO_EVENTO = '0b9e4f2a-0000-4000-8000-000000000001'
export const ID_DO_JOGO = '0b9e4f2a-0000-4000-8000-0000000000a1'
export const ID_DA_FESTA = '0b9e4f2a-0000-4000-8000-0000000000a2'

export function eventoDoCalendario(parcial: Partial<EventoDoCalendario> = {}): EventoDoCalendario {
  return {
    id: ID_DO_EVENTO,
    titulo: 'Amistoso contra o Vila',
    inicio: '2026-12-12T19:30:00-03:00',
    local: 'Campo do bairro',
    categoria_nome: 'Jogo',
    situacao: 'PUBLICADO',
    ...parcial,
  }
}

export function eventoDaLista(parcial: Partial<EventoDaLista> = {}): EventoDaLista {
  return {
    ...eventoDoCalendario(),
    categoria_id: ID_DO_JOGO,
    envolve_custo: false,
    proponente_id: '0b9e4f2a-0000-4000-8000-0000000000f1',
    ...parcial,
  }
}

export function paginaDeEventos(itens: EventoDaLista[], temMais = false): Responder {
  return () => json(200, { itens, tem_mais: temMais })
}

export function categoriasDeEvento(): Responder {
  return () =>
    json(200, [
      { id: ID_DO_JOGO, nome: 'Jogo', ativa: true },
      { id: ID_DA_FESTA, nome: 'Festa', ativa: true },
    ])
}

/** Rotas dos eventos sobre as rotas base de um usuário logado; `acoes` são as ações gerais de eventos. */
export function apiDeEventos(acoes: string[], extras: Record<string, Responder> = {}) {
  return apiFinanceiroFalsa(
    rotasBaseFinanceiro({
      [ACOES_DE_EVENTOS]: () => json(200, { acoes }),
      [CALENDARIO]: () => json(200, []),
      [LISTA_DE_EVENTOS]: paginaDeEventos([]),
      [CATEGORIAS_DE_EVENTO]: categoriasDeEvento(),
      ...extras,
    }),
  )
}

type DetalheDoEvento = components['schemas']['EventosDetalhe']

export const ID_DA_SOLICITACAO_DO_EVENTO = '0b9e4f2a-0000-4000-8000-0000000000b1'
export const ID_DO_ORCAMENTO = '0b9e4f2a-0000-4000-8000-0000000000b2'
export const PROPONENTE = { id: '0b9e4f2a-0000-4000-8000-0000000000f1', nome: 'Paula Proponente' }
export const APROVADORA = { id: '0b9e4f2a-0000-4000-8000-0000000000f2', nome: 'Dora Aprovadora' }
export const DETALHE_DO_EVENTO = `GET /api/v1/eventos/${ID_DO_EVENTO}/`
export const HISTORICO_DO_EVENTO = `GET /api/v1/eventos/${ID_DO_EVENTO}/historico/`
export const PRESENCA = `POST /api/v1/eventos/${ID_DO_EVENTO}/presenca/`
export const SOLICITACAO_DO_EVENTO = `GET /api/v1/aprovacoes/solicitacoes/${ID_DA_SOLICITACAO_DO_EVENTO}/`
export const SOLICITACAO_DO_ORCAMENTO = `GET /api/v1/aprovacoes/solicitacoes/${ID_DO_ORCAMENTO}/`
export const SAIDAS = 'GET /api/v1/financeiro/saidas/'

export function detalheDoEvento(parcial: Partial<DetalheDoEvento> = {}): DetalheDoEvento {
  return {
    id: ID_DO_EVENTO,
    titulo: 'Amistoso contra o Vila',
    descricao: 'Jogo de fim de ano',
    inicio: '2026-12-20T19:30:00-03:00',
    local: 'Campo do bairro',
    categoria_id: ID_DO_JOGO,
    categoria_nome: 'Jogo',
    envolve_custo: false,
    situacao: 'PUBLICADO',
    criado_em: '2026-12-01T13:00:00-03:00',
    proponente: PROPONENTE,
    solicitacao_do_evento: { id: ID_DA_SOLICITACAO_DO_EVENTO, situacao: 'APROVADA' },
    orcamento: null,
    presencas: { vou: [APROVADORA], nao_vou: [], sem_resposta: [PROPONENTE], minha: null },
    realizacao: null,
    cancelamento: null,
    acoes: ['responder_presenca'],
    ...parcial,
  }
}

/** O detalhe do motor da solicitação do evento, com a primeira versão decidida. */
export function solicitacaoDoEvento(parcial: Record<string, unknown> = {}) {
  return {
    id: ID_DA_SOLICITACAO_DO_EVENTO,
    tipo: 'evento',
    tipo_nome: 'Evento',
    tem_valor: false,
    situacao: 'APROVADA',
    solicitante: PROPONENTE,
    aprovador_indicado: null,
    numero_da_versao_atual: 1,
    criada_em: '2026-12-01T13:00:00-03:00',
    atualizada_em: '2026-12-02T13:00:00-03:00',
    versoes: [
      {
        numero: 1,
        conteudo: {
          evento_id: ID_DO_EVENTO,
          titulo: 'Amistoso contra o Vila',
          descricao: 'Jogo de fim de ano',
          inicio: '2026-12-20T19:30:00-03:00',
          local: 'Campo do bairro',
          categoria_id: ID_DO_JOGO,
          categoria_nome: 'Jogo',
          envolve_custo: false,
        },
        valor: null,
        resumo: 'Amistoso contra o Vila',
        autor: PROPONENTE,
        justificativa: '',
        criada_em: '2026-12-01T13:00:00-03:00',
        decisao: {
          tipo: 'APROVAR',
          aprovador: APROVADORA,
          motivo_id: '0b9e4f2a-0000-4000-8000-0000000000m1',
          motivo_texto: 'Data disponível',
          texto: '',
          mensagem: '',
          teto_sugerido: null,
          aprovacao_propria: false,
          criada_em: '2026-12-02T13:00:00-03:00',
        },
      },
    ],
    acoes: [],
    ...parcial,
  }
}

export function historicoDoEvento() {
  return [
    {
      acao: 'EVENTO_PROPOSTO',
      ator: PROPONENTE,
      justificativa: '',
      criado_em: '2026-12-01T13:00:00-03:00',
    },
    { acao: 'EVENTO_PUBLICADO', ator: null, justificativa: '', criado_em: '2026-12-02T13:00:00-03:00' },
  ]
}

/** As rotas do detalhe de um evento, com a solicitação do evento e o histórico. */
export function rotasDoDetalheDoEvento(
  detalhe: DetalheDoEvento = detalheDoEvento(),
): Record<string, Responder> {
  return {
    [DETALHE_DO_EVENTO]: () => json(200, detalhe),
    [HISTORICO_DO_EVENTO]: () => json(200, historicoDoEvento()),
    [SOLICITACAO_DO_EVENTO]: () => json(200, solicitacaoDoEvento()),
  }
}

export const REFERENCIAS_DO_EVENTO = 'GET /api/v1/eventos/referencias/'
export const PROPOR = 'POST /api/v1/eventos/'

export function referenciasDoEvento(parcial: Record<string, unknown> = {}): Responder {
  return () =>
    json(200, {
      categorias: [
        { id: ID_DO_JOGO, nome: 'Jogo' },
        { id: ID_DA_FESTA, nome: 'Festa' },
      ],
      aprovadores_eventos: [APROVADORA, PROPONENTE],
      precisa_indicar_aprovador: false,
      aprovadores_elegiveis: [],
      ...parcial,
    })
}

export const EDITAR = `POST /api/v1/eventos/${ID_DO_EVENTO}/editar/`
export const REABRIR = `POST /api/v1/eventos/${ID_DO_EVENTO}/reabrir/`
export const REALIZAR = `POST /api/v1/eventos/${ID_DO_EVENTO}/realizar/`
export const CANCELAR = `POST /api/v1/eventos/${ID_DO_EVENTO}/cancelar/`
export const ORCAMENTO = `POST /api/v1/eventos/${ID_DO_EVENTO}/orcamento/`
