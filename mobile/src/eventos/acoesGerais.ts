// O que o usuário pode ver ou iniciar em eventos, como a API informa (ADR-026). O app não decide permissão
// nem lê cargo ou papel (RNF-16).
import { useQuery } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'

export const CHAVE_DAS_ACOES_DE_EVENTOS = ['eventos', 'acoes-gerais'] as const

const VER_EVENTOS = 'ver_eventos'
const PROPOR_EVENTO = 'propor_evento'

// Consultada ao entrar na área logada, na volta ao primeiro plano e na volta da rede.
export function useAcoesGeraisEventos() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DAS_ACOES_DE_EVENTOS,
    queryFn: () => resultado(api.logada.GET('/api/v1/eventos/acoes/')),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

/** Se a API diz que o usuário vê os eventos. Sem resposta, não vê. */
export function useVeEventos(): boolean {
  return useAcoesGeraisEventos().data?.acoes.includes(VER_EVENTOS) ?? false
}

/** Se a API diz que o usuário pode propor um evento. */
export function usePodeProporEvento(): boolean {
  return useAcoesGeraisEventos().data?.acoes.includes(PROPOR_EVENTO) ?? false
}
