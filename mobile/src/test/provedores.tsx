// Monta os provedores do app em volta de uma tela ou gancho de teste, com as fronteiras falsas.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { ProvedorDaApi } from '@/api/ProvedorDaApi'
import { ProvedorDeMarca } from '@/marca/ProvedorDeMarca'

import type { apiFalsa } from './apiFalsa'

export const ENDERECO_DE_TESTE = 'http://localhost:8080'

export function criarProvedores(api: ReturnType<typeof apiFalsa>, extra?: (filhos: ReactNode) => ReactNode) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  function Provedores({ children }: { children: ReactNode }) {
    return (
      <ProvedorDaApi endereco={ENDERECO_DE_TESTE} fetch={api.fetch}>
        <QueryClientProvider client={cliente}>
          <ProvedorDeMarca>{extra ? extra(children) : children}</ProvedorDeMarca>
        </QueryClientProvider>
      </ProvedorDaApi>
    )
  }
  return { Provedores, cliente }
}
