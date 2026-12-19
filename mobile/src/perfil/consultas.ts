// As consultas de "Meu perfil", só em memória (ADR-025). São sempre as do próprio usuário: nenhuma rota com
// o ID de outra pessoa é chamada (RF-100, RN-008).
import { useQuery } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

export type DadosDoCadastro = components['schemas']['Dados']

// De quem é o perfil mostrado. Hoje só o próprio.
export type PerfilDe = 'proprio'

export function usePerfil(de: PerfilDe) {
  const api = useApi()
  return useQuery({
    queryKey: ['relatorios', 'perfil', de],
    queryFn: () => resultado(api.logada.GET('/api/v1/relatorios/perfil/')),
    retry: false,
    staleTime: 0,
  })
}

export function useMeuAcesso() {
  const api = useApi()
  return useQuery({
    queryKey: ['permissoes', 'minhas'],
    queryFn: () => resultado(api.logada.GET('/api/v1/permissoes/minhas/')),
    retry: false,
    staleTime: 0,
  })
}
