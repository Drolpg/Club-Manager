// Fábricas e rotas falsas dos catálogos do clube (motivos e categorias), sobre as da administração.
import { act, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import type { components } from '@/api/esquema'

import { json, type Responder } from './apiFalsa'
import { abrirApp } from './app'
import {
  ACOES_DE_APROVACOES,
  ACOES_DE_COMUNICACAO,
  ACOES_DE_EVENTOS,
  ACOES_DO_FINANCEIRO,
  comAcoes,
} from './painelFalso'
import { apiDaAdministracao } from './usuariosFalsos'

export type MotivoFalso = components['schemas']['Motivo']
export type TipoDeDecisaoFalso = components['schemas']['TipoDeDecisao']

export const TIPOS_DE_DECISAO = 'GET /api/v1/aprovacoes/tipos-de-decisao/'
export const MOTIVOS = 'GET /api/v1/aprovacoes/motivos/'
export const CRIAR_MOTIVO = 'POST /api/v1/aprovacoes/motivos/'
export const rotaDoMotivo = (id: string, acao: 'editar' | 'desativar' | 'reativar') =>
  `POST /api/v1/aprovacoes/motivos/${id}/${acao}/`

export const TIPOS: TipoDeDecisaoFalso[] = [
  { codigo: 'tipo_alfa', nome: 'Recusa de teste' },
  { codigo: 'tipo_beta', nome: 'Estorno de teste' },
]

export function idDoCatalogo(numero: number): string {
  return `0c9e4f2a-0000-4000-8000-${String(700 + numero).padStart(12, '0')}`
}

export function motivo(numero: number, parcial: Partial<MotivoFalso> = {}): MotivoFalso {
  const ativo = parcial.ativo ?? true
  return {
    id: idDoCatalogo(numero),
    tipo_de_decisao: 'tipo_alfa',
    texto: `Motivo ${numero}`,
    ativo,
    acoes: ['editar', ativo ? 'desativar' : 'reativar'],
    ...parcial,
  }
}

export function listaDe<T>(...itens: T[]): Responder {
  return () => json(200, itens)
}

/** O admin com todos os códigos dos catálogos e as listas vazias. */
export function apiDosCatalogos(extras: Record<string, Responder> = {}) {
  return apiDaAdministracao([], {
    [ACOES_DE_APROVACOES]: comAcoes('gerenciar_motivos'),
    [ACOES_DO_FINANCEIRO]: comAcoes('gerenciar_categorias', 'gerenciar_chaves_pix'),
    [ACOES_DE_EVENTOS]: comAcoes('gerenciar_categorias'),
    [ACOES_DE_COMUNICACAO]: comAcoes('gerenciar_categorias'),
    [TIPOS_DE_DECISAO]: listaDe(...TIPOS),
    [MOTIVOS]: listaDe(),
    ...extras,
  })
}

export async function abrirCatalogo(api: ReturnType<typeof apiDosCatalogos>, rota: string, titulo: string) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(rota as never))
  await screen.findByRole('header', { name: titulo })
}
