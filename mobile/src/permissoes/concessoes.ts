// O catálogo, as concessões ativas e os comandos sobre elas (RF-169).
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

export type Concessao = components['schemas']['Concessao']
export type TipoDeAlvo = components['schemas']['AlvoTipoEnum']

export const CHAVE_DAS_CONCESSOES = ['permissoes', 'concessoes'] as const

export function useCatalogo() {
  const api = useApi()
  return useQuery({
    queryKey: ['permissoes', 'catalogo'],
    queryFn: () => resultado(api.logada.GET('/api/v1/permissoes/catalogo/')),
    retry: false,
    staleTime: 0,
  })
}

export function useConcessoes() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DAS_CONCESSOES,
    queryFn: () => resultado(api.logada.GET('/api/v1/permissoes/concessoes/')),
    retry: false,
    staleTime: 0,
  })
}

export function useComandosDeConcessao() {
  const api = useApi()
  return useMemo(
    () => ({
      // A API responde 201 quando cria e 200 quando a concessão já existia.
      conceder: async (permissao: string, alvoTipo: TipoDeAlvo, alvoId: string) => {
        let status = 0
        const concessao = await resultado(
          api.logada
            .POST('/api/v1/permissoes/concessoes/', {
              body: { permissao, alvo_tipo: alvoTipo, alvo_id: alvoId },
            })
            .then((resposta) => {
              status = resposta.response.status
              return resposta
            }),
        )
        return { concessao, criada: status === 201 }
      },
      revogar: (concessaoId: string) =>
        resultado(
          api.logada.POST('/api/v1/permissoes/concessoes/{concessao_id}/revogar/', {
            params: { path: { concessao_id: concessaoId } },
          }),
        ),
    }),
    [api],
  )
}
