// Fábricas e rotas falsas de cargos, setores e classificação, sobre as da administração.
import { fireEvent, screen } from '@testing-library/react-native'

import type { components } from '@/api/esquema'

import { json, type Responder } from './apiFalsa'
import { abrirMais, apiDaAdministracao } from './usuariosFalsos'

export type ItemFalso = components['schemas']['CargoOuSetorComAcoes']
export type Tipo = 'cargos' | 'setores'

export const ACOES_DE_PERMISSOES = 'GET /api/v1/permissoes/acoes/'
export const TODAS_AS_ACOES_DE_PERMISSOES = [
  'gerenciar_cargos',
  'gerenciar_setores',
  'gerenciar_permissoes',
]

export const rotaDosItens = (tipo: Tipo) => `GET /api/v1/permissoes/${tipo}/`
export const rotaDeCriarItem = (tipo: Tipo) => `POST /api/v1/permissoes/${tipo}/`
export const rotaDoItem = (tipo: Tipo, id: string, acao: 'renomear' | 'desativar' | 'reativar') =>
  `POST /api/v1/permissoes/${tipo}/${id}/${acao}/`

export function idDoItem(numero: number): string {
  return `0c9e4f2a-0000-4000-8000-${String(900 + numero).padStart(12, '0')}`
}

export function item(numero: number, parcial: Partial<ItemFalso> = {}): ItemFalso {
  const ativo = parcial.ativo ?? true
  return {
    id: idDoItem(numero),
    nome: `Item ${numero}`,
    ativo,
    acoes: ['renomear', ativo ? 'desativar' : 'reativar'],
    ...parcial,
  }
}

export function listaDeItens(...itens: ItemFalso[]): Responder {
  return () => json(200, itens)
}

/** A API do admin com as ações gerais de permissões e as listas vazias de cargos e setores. */
export function apiDasPermissoes(
  acoes: string[] = TODAS_AS_ACOES_DE_PERMISSOES,
  extras: Record<string, Responder> = {},
) {
  return apiDaAdministracao([], {
    [ACOES_DE_PERMISSOES]: () => json(200, { acoes }),
    [rotaDosItens('cargos')]: listaDeItens(),
    [rotaDosItens('setores')]: listaDeItens(),
    ...extras,
  })
}

export type DetalheFalso = components['schemas']['DetalheDoUsuarioParaAdmin']
export type ReferenciasFalsas = components['schemas']['PermissoesReferencias']

export const REFERENCIAS = 'GET /api/v1/permissoes/referencias/'
export const rotaDoDetalhe = (usuarioId: string) => `GET /api/v1/permissoes/usuarios/${usuarioId}/`
export const rotaDaClassificacao = (usuarioId: string) =>
  `PUT /api/v1/permissoes/usuarios/${usuarioId}/classificacao/`

export const cargoOuSetor = (numero: number, nome: string, ativo = true) => ({
  id: idDoItem(numero),
  nome,
  ativo,
})

export function detalhe(parcial: Partial<DetalheFalso> = {}): DetalheFalso {
  return {
    cargo: null,
    setores: [],
    permissoes: [],
    acesso_total: { concedido: false, concessao_id: null },
    acoes: ['classificar', 'conceder_acesso_total'],
    ...parcial,
  }
}

export function referencias(parcial: Partial<ReferenciasFalsas> = {}): ReferenciasFalsas {
  return { cargos: [], setores: [], usuarios: [], ...parcial }
}

export async function abrirItens(api: ReturnType<typeof apiDasPermissoes>, tipo: Tipo) {
  await abrirMais(api)
  await fireEvent.press(await screen.findByTestId(`mais-${tipo}`))
  await screen.findByRole('header', { name: tipo === 'cargos' ? 'Cargos' : 'Setores' })
}
