// Os cargos, setores e usuários ativos que os formulários do admin oferecem (RF-169).
import { useQuery } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'

export const CHAVE_DAS_REFERENCIAS = ['permissoes', 'referencias'] as const

export function useReferenciasDePermissoes(habilitado: boolean) {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DAS_REFERENCIAS,
    queryFn: () => resultado(api.logada.GET('/api/v1/permissoes/referencias/')),
    enabled: habilitado,
    retry: false,
    staleTime: 0,
  })
}
