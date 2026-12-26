// O que o usuário pode ver ou iniciar em aprovações, como a API informa (ADR-026). O app não decide nada:
// a aba aparece só quando a API devolve "ver_solicitacoes" (RNF-16).
import { useQuery } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'

export const CHAVE_DAS_ACOES_GERAIS = ['aprovacoes', 'acoes-gerais'] as const

export const VER_SOLICITACOES = 'ver_solicitacoes'

// Consultada ao entrar, de novo na volta ao primeiro plano (o focusManager segue o AppState) e na volta da
// rede (o onlineManager segue o NetInfo). Sem tentativa automática, como as demais consultas do app.
export function useAcoesGerais({ refetchOnMount = true } = {}) {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DAS_ACOES_GERAIS,
    queryFn: () => resultado(api.logada.GET('/api/v1/aprovacoes/acoes/')),
    retry: false,
    staleTime: 0,
    refetchOnMount,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

/** Para "Mais": lê o que já foi consultado, sem perguntar de novo só por ela aparecer. */
export function useGerenciaMotivos(): boolean {
  return useAcoesGerais({ refetchOnMount: false }).data?.acoes.includes('gerenciar_motivos') ?? false
}

/** Se a API diz que o usuário vê as solicitações. Sem resposta, não vê. */
export function useVeSolicitacoes(): boolean {
  return useAcoesGerais({ refetchOnMount: false }).data?.acoes.includes(VER_SOLICITACOES) ?? false
}
