// O que o usuário pode administrar na marca, como a API informa (ADR-026). O app não decide permissão.
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'

// O prefixo não é o da marca pública: estas consultas são do usuário e somem na saída e no 401.
export const CHAVE_DAS_ACOES_DA_MARCA = ['marca-admin', 'acoes-gerais'] as const

export const GERENCIAR_MARCA = 'gerenciar_marca'

// Consultada só por "Mais", e não na entrada do app; depois, na volta ao primeiro plano e na volta da rede.
export function useGerenciaMarca(): boolean {
  const api = useApi()
  const consulta = useQuery({
    queryKey: CHAVE_DAS_ACOES_DA_MARCA,
    queryFn: () => resultado(api.logada.GET('/api/v1/marca/acoes/')),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
  return consulta.data?.acoes.includes(GERENCIAR_MARCA) ?? false
}

/** Uma recusa indica que o acesso mudou: só as ações são perguntadas de novo, nunca o cache inteiro. */
export function useAoRecusarDaMarca(): (erro: unknown) => void {
  const cliente = useQueryClient()
  return useCallback(
    (erro: unknown) => {
      if (erro instanceof ErroDaApi && erro.status === 403) {
        void cliente.invalidateQueries({ queryKey: CHAVE_DAS_ACOES_DA_MARCA })
      }
    },
    [cliente],
  )
}
