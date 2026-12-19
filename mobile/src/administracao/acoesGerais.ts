// O que o usuário pode administrar no acesso, como a API informa (ADR-026). O app não decide permissão nem lê
// cargo ou papel (RNF-16).
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'

export const CHAVE_DAS_ACOES_DO_ACESSO = ['acesso', 'acoes-gerais'] as const

export const GERENCIAR_USUARIOS = 'gerenciar_usuarios'
export const GERENCIAR_CONVITES = 'gerenciar_convites'

// Consultada só por "Mais", e não na entrada do app; depois, na volta ao primeiro plano e na volta da rede.
export function useAcoesGeraisDoAcesso() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DAS_ACOES_DO_ACESSO,
    queryFn: () => resultado(api.logada.GET('/api/v1/acesso/acoes/')),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

/** Uma recusa indica que o acesso mudou: só as ações são perguntadas de novo, nunca o cache inteiro. */
export function useAoRecusar(): (erro: unknown) => void {
  const cliente = useQueryClient()
  return useCallback(
    (erro: unknown) => {
      if (erro instanceof ErroDaApi && erro.status === 403) {
        void cliente.invalidateQueries({ queryKey: CHAVE_DAS_ACOES_DO_ACESSO })
      }
    },
    [cliente],
  )
}
