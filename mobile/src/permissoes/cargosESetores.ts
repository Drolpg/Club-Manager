// Cargos e setores têm as mesmas operações, em rotas paralelas (RF-169).
import { useQuery, type QueryKey } from '@tanstack/react-query'
import { useMemo } from 'react'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

export type TipoDeItem = 'cargos' | 'setores'
export type Item = components['schemas']['CargoOuSetorComAcoes']

export const chaveDosItens = (tipo: TipoDeItem) => ['permissoes', tipo] as const

// O nome e a situação de um item aparecem também nas referências, nas concessões e no detalhe do usuário.
export function chavesAoMudarItem(tipo: TipoDeItem): QueryKey[] {
  return [
    chaveDosItens(tipo),
    ['permissoes', 'referencias'],
    ['permissoes', 'concessoes'],
    ['permissoes', 'usuario'],
  ]
}

export function useItens(tipo: TipoDeItem) {
  const api = useApi()
  return useQuery({
    queryKey: chaveDosItens(tipo),
    queryFn: () =>
      resultado(
        tipo === 'cargos'
          ? api.logada.GET('/api/v1/permissoes/cargos/')
          : api.logada.GET('/api/v1/permissoes/setores/'),
      ),
    retry: false,
    staleTime: 0,
  })
}

export function useComandosDeItem(tipo: TipoDeItem) {
  const api = useApi()
  return useMemo(() => {
    const doItem = (id: string) => ({ params: { path: { item_id: id } } })
    const cargos = tipo === 'cargos'
    return {
      criar: (nome: string) =>
        resultado(
          cargos
            ? api.logada.POST('/api/v1/permissoes/cargos/', { body: { nome } })
            : api.logada.POST('/api/v1/permissoes/setores/', { body: { nome } }),
        ),
      renomear: (id: string, nome: string) =>
        resultado(
          cargos
            ? api.logada.POST('/api/v1/permissoes/cargos/{item_id}/renomear/', {
                ...doItem(id),
                body: { nome },
              })
            : api.logada.POST('/api/v1/permissoes/setores/{item_id}/renomear/', {
                ...doItem(id),
                body: { nome },
              }),
        ),
      desativar: (id: string) =>
        resultado(
          cargos
            ? api.logada.POST('/api/v1/permissoes/cargos/{item_id}/desativar/', doItem(id))
            : api.logada.POST('/api/v1/permissoes/setores/{item_id}/desativar/', doItem(id)),
        ),
      reativar: (id: string) =>
        resultado(
          cargos
            ? api.logada.POST('/api/v1/permissoes/cargos/{item_id}/reativar/', doItem(id))
            : api.logada.POST('/api/v1/permissoes/setores/{item_id}/reativar/', doItem(id)),
        ),
    }
  }, [api, tipo])
}
