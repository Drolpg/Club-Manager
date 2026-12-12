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

