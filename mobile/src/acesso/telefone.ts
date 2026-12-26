// O telefone da própria conta: lido do perfil e trocado pela rota logada. O perfil fica só em memória, sem
// atualização automática: um pedido na montagem de "Mais" e nenhum outro sozinho (ADR-025). A chave não é
// pública, então a saída e qualquer 401 a apagam.
import { useQuery, type QueryClient } from '@tanstack/react-query'

import { resultado, type ClienteDaApi } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

type Perfil = components['schemas']['Perfil']

export const CHAVE_DO_PERFIL = ['perfil'] as const

export function usePerfil() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DO_PERFIL,
    queryFn: () => resultado(api.logada.GET('/api/v1/relatorios/perfil/')),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

// Só o telefone vai no corpo; a API normaliza o número e devolve como gravou (RF-143).
export async function trocarTelefone(api: { logada: ClienteDaApi }, telefone: string): Promise<string> {
  const resposta = await resultado(api.logada.POST('/api/v1/acesso/telefone/', { body: { telefone } }))
  return resposta.telefone
}

/** Troca só o telefone do perfil em memória, quando ele está lá. */
export function guardarTelefone(cliente: QueryClient, telefone: string): void {
  cliente.setQueryData<Perfil>(CHAVE_DO_PERFIL, (perfil) =>
    perfil ? { ...perfil, dados: { ...perfil.dados, telefone } } : perfil,
  )
}
