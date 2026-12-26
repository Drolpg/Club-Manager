// Fábricas e rotas falsas dos catálogos do clube (motivos, categorias e chaves Pix).
// Ficam sobre as rotas da administração.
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

export type CategoriaFinanceiraFalsa = components['schemas']['FinanceiroCategoria']
export type CategoriaSimplesFalsa = components['schemas']['EventosCategoria']
export type ModuloDeCategoria = 'financeiro' | 'eventos' | 'comunicacao'

export const rotaDasCategorias = (modulo: ModuloDeCategoria) => `GET /api/v1/${modulo}/categorias/`
export const rotaDeCriarCategoria = (modulo: ModuloDeCategoria) => `POST /api/v1/${modulo}/categorias/`
export const rotaDaCategoria = (
  modulo: ModuloDeCategoria,
  id: string,
  acao: 'renomear' | 'editar' | 'desativar' | 'reativar',
) => `POST /api/v1/${modulo}/categorias/${id}/${acao}/`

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

export function categoriaFinanceira(
  numero: number,
  parcial: Partial<CategoriaFinanceiraFalsa> = {},
): CategoriaFinanceiraFalsa {
  const ativa = parcial.ativa ?? true
  return {
    id: idDoCatalogo(numero),
    nome: `Categoria ${numero}`,
    natureza: 'ENTRADA',
    ativa,
    criada_em: '2026-03-05T14:07:00-03:00',
    acoes: ['renomear', ativa ? 'desativar' : 'reativar'],
    ...parcial,
  }
}

/** Categoria de evento ou de documento, que têm a mesma forma. */
export function categoria(
  numero: number,
  parcial: Partial<CategoriaSimplesFalsa> = {},
): CategoriaSimplesFalsa {
  const ativa = parcial.ativa ?? true
  return {
    id: idDoCatalogo(numero),
    nome: `Categoria ${numero}`,
    ativa,
    acoes: ['editar', ativa ? 'desativar' : 'reativar'],
    ...parcial,
  }
}

export type ChavePixFalsa = components['schemas']['ChavePix']

export const CHAVES_PIX = 'GET /api/v1/financeiro/chaves-pix/'
export const CADASTRAR_CHAVE_PIX = 'POST /api/v1/financeiro/chaves-pix/'
export const rotaDaChavePix = (id: string, acao: 'editar' | 'marcar-padrao' | 'desativar' | 'reativar') =>
  `POST /api/v1/financeiro/chaves-pix/${id}/${acao}/`

/** Só chaves inventadas (RN-003). */
export function chavePix(numero: number, parcial: Partial<ChavePixFalsa> = {}): ChavePixFalsa {
  const ativa = parcial.ativa ?? true
  const padrao = parcial.padrao ?? false
  const daSituacao = ativa ? [...(padrao ? [] : ['marcar_padrao']), 'desativar'] : ['reativar']
  return {
    id: idDoCatalogo(numero),
    tipo: 'EMAIL',
    chave: `pix${numero}@clube.example`,
    nome_recebedor: 'Clube Exemplo',
    cidade: 'Curitiba',
    padrao,
    ativa,
    criada_em: '2026-03-05T14:07:00-03:00',
    acoes: ['editar', ...daSituacao],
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
    [CHAVES_PIX]: listaDe(),
    [rotaDasCategorias('financeiro')]: listaDe(),
    [rotaDasCategorias('eventos')]: listaDe(),
    [rotaDasCategorias('comunicacao')]: listaDe(),
    ...extras,
  })
}

export async function abrirCatalogo(api: ReturnType<typeof apiDosCatalogos>, rota: string, titulo: string) {
  await abrirApp(api)
  await screen.findByText(/^Olá/)
  await act(async () => router.push(rota as never))
  await screen.findByRole('header', { name: titulo })
}
