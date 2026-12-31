// Fábricas e rotas falsas dos relatórios. Datas fixas em dezembro de 2026, no fuso do clube.
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import type { components } from '@/api/esquema'

import { json, type Responder } from './apiFalsa'
import { abrirApp } from './app'
import { apiDoPainel, painelCompleto } from './painelFalso'

export type TipoFalso = components['schemas']['TipoDeRelatorio']
export type PedidoFalso = components['schemas']['PedidoDeRelatorio']

export const TIPOS = 'GET /api/v1/relatorios/tipos/'
export const PEDIDOS = 'GET /api/v1/relatorios/pedidos/'
export const PEDIR = 'POST /api/v1/relatorios/pedidos/'

export const rotaDoPedido = (id: string) => `GET /api/v1/relatorios/pedidos/${id}/`
export const rotaDoArquivo = (id: string) => `GET /api/v1/relatorios/pedidos/${id}/arquivo/`

export function idDoPedido(numero: number): string {
  return `0c9e4f2a-0000-4000-8000-${String(900 + numero).padStart(12, '0')}`
}

export const EXTRATO: TipoFalso = {
  codigo: 'EXTRATO',
  nome: 'Extrato',
  formatos: ['PDF', 'CSV'],
  parametros: 'PERIODO',
  em_tela: true,
}
export const PRESTACAO: TipoFalso = {
  codigo: 'PRESTACAO',
  nome: 'Prestação de contas',
  formatos: ['PDF', 'CSV'],
  parametros: 'PERIODO_E_PENDENTES',
  em_tela: true,
}
export const FLUXO: TipoFalso = {
  codigo: 'FLUXO_DE_CAIXA',
  nome: 'Fluxo de caixa',
  formatos: ['PDF', 'CSV'],
  parametros: 'MESES',
  em_tela: true,
}
export const MEUS_DADOS: TipoFalso = {
  codigo: 'MEUS_DADOS',
  nome: 'Meus dados',
  formatos: ['CSV'],
  parametros: 'NENHUM',
  em_tela: false,
}

export const TODOS_OS_TIPOS = [EXTRATO, PRESTACAO, FLUXO, MEUS_DADOS]

export function pedido(numero: number, parcial: Partial<PedidoFalso> = {}): PedidoFalso {
  return {
    id: idDoPedido(numero),
    tipo: 'EXTRATO',
    tipo_nome: 'Extrato',
    formato: 'PDF',
    parametros: { de: '2026-11-01', ate: '2026-11-30' },
    situacao: 'PRONTO',
    pedido_em: '2026-12-10T14:05:00-03:00',
    concluido_em: '2026-12-10T14:06:00-03:00',
    expira_em: '2026-12-17T14:06:00-03:00',
    disponivel: true,
    codigo_da_falha: '',
    acoes: ['baixar'],
    ...parcial,
  }
}

export function naFila(numero: number, parcial: Partial<PedidoFalso> = {}): PedidoFalso {
  return pedido(numero, {
    situacao: 'NA_FILA',
    concluido_em: null,
    expira_em: null,
    disponivel: false,
    acoes: [],
    ...parcial,
  })
}

export function paginaDePedidos(itens: PedidoFalso[], temMais = false): Responder {
  return () => json(200, { itens, tem_mais: temMais })
}

/** As rotas dos relatórios sobre as de um usuário logado. */
export function apiDosRelatorios(extras: Record<string, Responder> = {}) {
  return apiDoPainel(painelCompleto(), {
    [TIPOS]: () => json(200, TODOS_OS_TIPOS),
    [PEDIDOS]: paginaDePedidos([]),
    ...extras,
  })
}

export async function abrirRelatorios(api: ReturnType<typeof apiDosRelatorios>) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push('/relatorios' as never))
  await screen.findByRole('header', { name: 'Relatórios' })
}

export async function escolher(nome: string) {
  await fireEvent.press(await screen.findByRole('radio', { name: nome }))
}
