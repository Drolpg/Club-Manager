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

export const rotaDoAcessoTotal = (usuarioId: string) =>
  `POST /api/v1/permissoes/usuarios/${usuarioId}/acesso-total/`

export const origem = (tipo: string, nome: string | null = null) => ({ tipo, id: null, nome })

export function referencias(parcial: Partial<ReferenciasFalsas> = {}): ReferenciasFalsas {
  return { cargos: [], setores: [], usuarios: [], ...parcial }
}

export type ConcessaoFalsa = components['schemas']['Concessao']
export type CatalogoFalso = components['schemas']['Catalogo']

export const CATALOGO = 'GET /api/v1/permissoes/catalogo/'
export const CONCESSOES = 'GET /api/v1/permissoes/concessoes/'
export const CONCEDER = 'POST /api/v1/permissoes/concessoes/'
export const rotaDeRevogar = (id: string) => `POST /api/v1/permissoes/concessoes/${id}/revogar/`

export function concessao(numero: number, parcial: Partial<ConcessaoFalsa> = {}): ConcessaoFalsa {
  return {
    id: idDoItem(500 + numero),
    permissao: 'marca.gerenciar',
    alvo_tipo: 'CARGO',
    alvo: { id: idDoItem(1), nome: 'Tesoureiro' },
    concedida_em: '2026-03-05T14:07:00-03:00',
    revogada_em: null,
    acoes: ['revogar'],
    ...parcial,
  }
}

/** A tela "Permissões" do admin: catálogo, concessões ativas e referências. */
export function apiDasConcessoes(extras: Record<string, Responder> = {}) {
  return apiDasPermissoes(undefined, {
    [CATALOGO]: () =>
      json(200, [
        { codigo: 'marca.gerenciar', nome: 'Gerenciar a marca', descricao: 'Muda cores e escudo.' },
        { codigo: 'acesso.total', nome: 'Acesso total', descricao: 'Todas as permissões.' },
      ] satisfies CatalogoFalso[]),
    [CONCESSOES]: () => json(200, []),
    [REFERENCIAS]: () =>
      json(
        200,
        referencias({
          cargos: [{ id: idDoItem(1), nome: 'Tesoureiro' }],
          setores: [{ id: idDoItem(3), nome: 'Base' }],
          usuarios: [{ id: idDoItem(7), nome: 'Diego Lima' }],
        }),
      ),
    ...extras,
  })
}

export async function abrirPermissoes(api: ReturnType<typeof apiDasPermissoes>) {
  await abrirMais(api)
  await fireEvent.press(await screen.findByTestId('mais-permissoes'))
  await screen.findByRole('header', { name: 'Permissões' })
}

export async function abrirItens(api: ReturnType<typeof apiDasPermissoes>, tipo: Tipo) {
  await abrirMais(api)
  await fireEvent.press(await screen.findByTestId(`mais-${tipo}`))
  await screen.findByRole('header', { name: tipo === 'cargos' ? 'Cargos' : 'Setores' })
}
