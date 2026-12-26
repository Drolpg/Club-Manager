// A lista de convites e os comandos sobre eles. A resposta de gerar e de regenerar traz o link: por isso os
// comandos são chamadas diretas, fora do cache de consultas e de mutações (RNF-07, RNF-17).
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'

export type Convite = components['schemas']['Convite']

export const CHAVE_DOS_CONVITES = ['acesso', 'convites'] as const

export function useConvites() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DOS_CONVITES,
    queryFn: () => resultado(api.logada.GET('/api/v1/acesso/convites/')),
    retry: false,
    staleTime: 0,
  })
}

export function useComandosDeConvite() {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  return useMemo(() => {
    const doConvite = (id: string) => ({ params: { path: { convite_id: id } } })
    return {
      gerar: () =>
        comChave(['convite'], (header) =>
          resultado(api.logada.POST('/api/v1/acesso/convites/', { params: { header } })),
        ),
      regenerar: (id: string) =>
        resultado(api.logada.POST('/api/v1/acesso/convites/{convite_id}/regenerar/', doConvite(id))),
      revogar: (id: string) =>
        resultado(api.logada.POST('/api/v1/acesso/convites/{convite_id}/revogar/', doConvite(id))),
    }
  }, [api, comChave])
}
