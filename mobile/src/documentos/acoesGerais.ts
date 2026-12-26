// O que o usuário pode ver ou iniciar nos documentos e nas atas, como a API informa (ADR-026). O app não
// decide permissão nem lê cargo ou papel (RNF-16).
import { useQuery } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'

export const CHAVE_DAS_ACOES_DA_COMUNICACAO = ['comunicacao', 'acoes-gerais'] as const

const VER_DOCUMENTOS = 'ver_documentos'
const ENVIAR_DOCUMENTO = 'enviar_documento'
const REGISTRAR_ATA = 'registrar_ata'

// Consultada ao entrar na área logada, na volta ao primeiro plano e na volta da rede.
export function useAcoesGeraisComunicacao({ refetchOnMount = true } = {}) {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DAS_ACOES_DA_COMUNICACAO,
    queryFn: () => resultado(api.logada.GET('/api/v1/comunicacao/acoes/')),
    retry: false,
    staleTime: 0,
    refetchOnMount,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

/** Para "Mais": lê o que já foi consultado, sem perguntar de novo só por ela aparecer. */
export function useGerenciaCategoriasDeDocumento(): boolean {
  const consulta = useAcoesGeraisComunicacao({ refetchOnMount: false })
  return consulta.data?.acoes.includes('gerenciar_categorias') ?? false
}

/** Se a API diz que o usuário vê os documentos. Sem resposta, não vê. */
export function useVeDocumentos(): boolean {
  return (
    useAcoesGeraisComunicacao({ refetchOnMount: false }).data?.acoes.includes(VER_DOCUMENTOS) ?? false
  )
}

/** Se a API diz que o usuário pode enviar um documento. */
export function usePodeEnviarDocumento(): boolean {
  return (
    useAcoesGeraisComunicacao({ refetchOnMount: false }).data?.acoes.includes(ENVIAR_DOCUMENTO) ?? false
  )
}

/** Se a API diz que o usuário pode registrar uma ata. */
export function usePodeRegistrarAta(): boolean {
  return (
    useAcoesGeraisComunicacao({ refetchOnMount: false }).data?.acoes.includes(REGISTRAR_ATA) ?? false
  )
}
