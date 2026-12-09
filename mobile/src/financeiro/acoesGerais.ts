// O que o usuário pode ver ou iniciar no financeiro, como a API informa (ADR-026). O app não decide
// permissão nem lê cargo ou papel (RNF-16).
import { useQuery } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'

export const CHAVE_DAS_ACOES_DO_FINANCEIRO = ['financeiro', 'acoes-gerais'] as const

const VER_COBRANCAS = 'ver_cobrancas'
const CRIAR_COBRANCA = 'criar_cobranca'
const CRIAR_COBRANCAS_EM_LOTE = 'criar_cobrancas_em_lote'

// Consultada ao entrar na área logada, na volta ao primeiro plano e na volta da rede.
export function useAcoesGeraisFinanceiro() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DAS_ACOES_DO_FINANCEIRO,
    queryFn: () => resultado(api.logada.GET('/api/v1/financeiro/acoes/')),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

/** Se a API diz que o usuário vê a lista de gestão de cobranças. Sem resposta, não vê. */
export function useVeCobrancas(): boolean {
  return useAcoesGeraisFinanceiro().data?.acoes.includes(VER_COBRANCAS) ?? false
}

/** Se a API diz que o usuário pode criar cobrança avulsa. */
export function usePodeCriarCobranca(): boolean {
  return useAcoesGeraisFinanceiro().data?.acoes.includes(CRIAR_COBRANCA) ?? false
}

/** Se a API diz que o usuário pode criar cobranças em lote. */
export function usePodeCriarLote(): boolean {
  return useAcoesGeraisFinanceiro().data?.acoes.includes(CRIAR_COBRANCAS_EM_LOTE) ?? false
}
