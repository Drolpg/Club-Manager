// A classificação e as permissões de um usuário como o admin as vê, com as ações que a API informa (ADR-026).
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

export type Detalhe = components['schemas']['DetalheDoUsuarioParaAdmin']

export const CLASSIFICAR = 'classificar'
export const CONCEDER_ACESSO_TOTAL = 'conceder_acesso_total'
export const REVOGAR_ACESSO_TOTAL = 'revogar_acesso_total'

export const chaveDoDetalhe = (usuarioId: string) => ['permissoes', 'usuario', usuarioId] as const

const doUsuario = (usuarioId: string) => ({ params: { path: { usuario_id: usuarioId } } })

export function useDetalheDePermissoes(usuarioId: string) {
  const api = useApi()
  return useQuery({
    queryKey: chaveDoDetalhe(usuarioId),
    queryFn: () =>
      resultado(api.logada.GET('/api/v1/permissoes/usuarios/{usuario_id}/', doUsuario(usuarioId))),
    retry: false,
    staleTime: 0,
  })
}

export function useComandosDoDetalhe(usuarioId: string) {
  const api = useApi()
  return useMemo(
    () => ({
      classificar: (cargoId: string | null, setorIds: string[]) =>
        resultado(
          api.logada.PUT('/api/v1/permissoes/usuarios/{usuario_id}/classificacao/', {
            ...doUsuario(usuarioId),
            body: { cargo_id: cargoId, setor_ids: setorIds },
          }),
        ),
      // O app não conhece o código do acesso total: a API concede por uma rota própria.
      concederAcessoTotal: () =>
        resultado(
          api.logada.POST('/api/v1/permissoes/usuarios/{usuario_id}/acesso-total/', doUsuario(usuarioId)),
        ),
    }),
    [api, usuarioId],
  )
}
