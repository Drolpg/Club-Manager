// O que o usuário pode administrar em permissões, como a API informa (ADR-026). O app não decide
// permissão nem lê cargo ou papel (RNF-16).
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'

export const CHAVE_DAS_ACOES_DE_PERMISSOES = ['permissoes', 'acoes-gerais'] as const

export const GERENCIAR_CARGOS = 'gerenciar_cargos'
export const GERENCIAR_SETORES = 'gerenciar_setores'
export const GERENCIAR_PERMISSOES = 'gerenciar_permissoes'

// Consultada só por "Mais", e não na entrada do app; depois, na volta ao primeiro plano e na volta da rede.
export function useAcoesGeraisDePermissoes() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DAS_ACOES_DE_PERMISSOES,
    queryFn: () => resultado(api.logada.GET('/api/v1/permissoes/acoes/')),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

/** Uma recusa indica que o acesso mudou: só as ações são perguntadas de novo, nunca o cache inteiro. */
export function useAoRecusarDePermissoes(): (erro: unknown) => void {
  const cliente = useQueryClient()
  return useCallback(
    (erro: unknown) => {
      if (erro instanceof ErroDaApi && erro.status === 403) {
        void cliente.invalidateQueries({ queryKey: CHAVE_DAS_ACOES_DE_PERMISSOES })
      }
    },
    [cliente],
  )
}
