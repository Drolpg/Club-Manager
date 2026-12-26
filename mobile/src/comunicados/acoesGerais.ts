// O que o usuário pode ver ou iniciar no feed e nos comunicados, sobre a mesma consulta de ações gerais
// da comunicação (ADR-026, RNF-16).
import { useAcoesGeraisComunicacao } from '@/documentos/acoesGerais'

const VER_FEED = 'ver_feed'
const PUBLICAR_COMUNICADO = 'publicar_comunicado'
const VER_DESPUBLICADOS = 'ver_despublicados'

/** Se a API informa que o usuário vê o feed. Sem resposta, não vê. */
export function useVeFeed(): boolean {
  return useAcoesGeraisComunicacao({ refetchOnMount: false }).data?.acoes.includes(VER_FEED) ?? false
}

/** Se a API informa que o usuário pode publicar um comunicado ou uma pauta. */
export function usePodePublicarComunicado(): boolean {
  return (
    useAcoesGeraisComunicacao({ refetchOnMount: false }).data?.acoes.includes(PUBLICAR_COMUNICADO) ??
    false
  )
}

/** Se a API informa que a tela de despublicados tem sentido para o usuário. */
export function useVeDespublicados(): boolean {
  return (
    useAcoesGeraisComunicacao({ refetchOnMount: false }).data?.acoes.includes(VER_DESPUBLICADOS) ?? false
  )
}
