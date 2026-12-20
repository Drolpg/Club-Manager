// Os usuários como o admin os vê: situação, papel, cargo e as ações são os que a API informa (ADR-026).
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

export type Usuario = components['schemas']['UsuarioDoAdmin']

export const CHAVE_DOS_USUARIOS = ['acesso', 'usuarios'] as const

export function useUsuarios() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DOS_USUARIOS,
    queryFn: () => resultado(api.logada.GET('/api/v1/acesso/usuarios/')),
    retry: false,
    staleTime: 0,
  })
}

export function useComandosDeUsuario(id: string) {
  const api = useApi()
  return useMemo(() => {
    const doUsuario = { params: { path: { usuario_id: id } } }
    return {
      desativar: () =>
        resultado(api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/desativar/', doUsuario)),
      reativar: () => resultado(api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/reativar/', doUsuario)),
      tornar_admin: () =>
        resultado(api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/tornar-admin/', doUsuario)),
      remover_admin: () =>
        resultado(api.logada.POST('/api/v1/acesso/usuarios/{usuario_id}/remover-admin/', doUsuario)),
    }
  }, [api, id])
}
