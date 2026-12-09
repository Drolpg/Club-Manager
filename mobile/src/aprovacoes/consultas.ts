// As consultas das aprovações, só em memória (ADR-025). Nenhuma se refaz sozinha: um pedido só acontece na
// montagem de quem usa a consulta, ao puxar a lista para baixo ou quando o próprio app a invalida.
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

import { CHAVE_DAS_ACOES_GERAIS } from './acoesGerais'

export type ItemDaLista = components['schemas']['ItemDaLista']

export const SEM_ATUALIZACAO_AUTOMATICA = {
  retry: false,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const

/**
 * Uma recusa por falta de permissão numa rota da área diz que o acesso mudou (por exemplo, o cargo foi
 * retirado): as ações gerais são consultadas de novo, e a aba some se a API disser que o usuário não vê mais.
 */
export function aoRecusarAcesso(cliente: QueryClient, erro: unknown): void {
  if (erro instanceof ErroDaApi && erro.status === 403) {
    void cliente.invalidateQueries({ queryKey: CHAVE_DAS_ACOES_GERAIS })
  }
}

// Espera o pedido e, se a API recusar por permissão, avisa as ações gerais antes de devolver o erro.
async function daArea<T>(cliente: QueryClient, pedido: Promise<T>): Promise<T> {
  try {
    return await pedido
  } catch (erro) {
    aoRecusarAcesso(cliente, erro)
    throw erro
  }
}

// Da que espera há mais tempo para a mais recente, inteira, como a API devolve (RF-044).
export function useFila() {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['aprovacoes', 'fila'],
    queryFn: () => daArea(cliente, resultado(api.logada.GET('/api/v1/aprovacoes/fila/'))),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}
