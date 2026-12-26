// O que o usuário pode ver ou iniciar em eventos, como a API informa (ADR-026). O app não decide permissão
// nem lê cargo ou papel (RNF-16).
import { useQuery } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'

export const CHAVE_DAS_ACOES_DE_EVENTOS = ['eventos', 'acoes-gerais'] as const

const VER_EVENTOS = 'ver_eventos'
const PROPOR_EVENTO = 'propor_evento'

// Consultada ao entrar na área logada, na volta ao primeiro plano e na volta da rede.
export function useAcoesGeraisEventos({ refetchOnMount = true } = {}) {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DAS_ACOES_DE_EVENTOS,
    queryFn: () => resultado(api.logada.GET('/api/v1/eventos/acoes/')),
    retry: false,
    staleTime: 0,
    refetchOnMount,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

/** Para "Mais": lê o que já foi consultado, sem perguntar de novo só por ela aparecer. */
export function useGerenciaCategoriasDeEvento(): boolean {
  const consulta = useAcoesGeraisEventos({ refetchOnMount: false })
  return consulta.data?.acoes.includes('gerenciar_categorias') ?? false
}

/** Se a API diz que o usuário vê os eventos. Sem resposta, não vê. */
export function useVeEventos(): boolean {
  return useAcoesGeraisEventos({ refetchOnMount: false }).data?.acoes.includes(VER_EVENTOS) ?? false
}

/** Se a API diz que o usuário pode propor um evento. */
export function usePodeProporEvento(): boolean {
  return useAcoesGeraisEventos({ refetchOnMount: false }).data?.acoes.includes(PROPOR_EVENTO) ?? false
}
