// As listas completas dos catálogos do clube, para quem os mantém (RF-169).
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useCallback } from 'react'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'

const DA_GESTAO = { retry: false, staleTime: 0 } as const

export function useTiposDeDecisao() {
  const api = useApi()
  return useQuery({
    queryKey: ['aprovacoes', 'tipos-de-decisao'],
    queryFn: () => resultado(api.logada.GET('/api/v1/aprovacoes/tipos-de-decisao/')),
    ...DA_GESTAO,
  })
}

export function useTodosOsMotivos() {
  const api = useApi()
  return useQuery({
    queryKey: ['aprovacoes', 'motivos', 'todos'],
    queryFn: () =>
      resultado(api.logada.GET('/api/v1/aprovacoes/motivos/', { params: { query: { todos: true } } })),
    ...DA_GESTAO,
  })
}

/** Uma recusa indica que o acesso mudou: só as ações daquele módulo são perguntadas de novo. */
export function useAoRecusarDoModulo(chave: QueryKey): (erro: unknown) => void {
  const cliente = useQueryClient()
  return useCallback(
    (erro: unknown) => {
      if (erro instanceof ErroDaApi && erro.status === 403) {
        void cliente.invalidateQueries({ queryKey: chave })
      }
    },
    [cliente, chave],
  )
}
