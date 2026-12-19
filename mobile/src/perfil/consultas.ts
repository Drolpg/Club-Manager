// As consultas de "Meu perfil", só em memória (ADR-025). São sempre as do próprio usuário: nenhuma rota com
// o ID de outra pessoa é chamada (RF-100, RN-008).
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

export type DadosDoCadastro = components['schemas']['Dados']
export type CobrancaDoPerfil = components['schemas']['Cobranca']
export type EventoDoPerfil = components['schemas']['Evento']

const POR_PAGINA = 10

interface Pagina<Item> {
  itens: Item[]
  tem_mais: boolean
}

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

// A primeira página vem com o perfil; as seguintes, só quando a pessoa pede, a partir da última mostrada.
function useComPaginasSeguintes<Item extends { id: string }>(
  chave: readonly string[],
  primeira: Pagina<Item>,
  buscar: (antes: string) => Promise<Pagina<Item>>,
) {
  const ancora = primeira.itens.at(-1)?.id ?? ''
  const seguintes = useInfiniteQuery({
    // Se o fim da primeira página muda, as seguintes deixam de valer.
    queryKey: ['relatorios', 'perfil', ...chave, ancora],
    queryFn: ({ pageParam }) => buscar(pageParam),
    initialPageParam: ancora,
    getNextPageParam: (ultima) => (ultima.tem_mais ? ultima.itens.at(-1)?.id : undefined),
    enabled: false,
    retry: false,
    gcTime: 0,
  })
  const paginas = seguintes.data?.pages ?? []
  return {
    itens: [...primeira.itens, ...paginas.flatMap((pagina) => pagina.itens)],
    temMais: seguintes.data ? seguintes.hasNextPage : primeira.tem_mais,
    erro: seguintes.error,
    carregando: seguintes.isFetching,
    carregarMais: () => void (seguintes.data ? seguintes.fetchNextPage() : seguintes.refetch()),
  }
}

export function useCobrancasDoPerfil(de: PerfilDe, primeira: Pagina<CobrancaDoPerfil>) {
  const api = useApi()
  return useComPaginasSeguintes([de, 'cobrancas'], primeira, (antes) =>
    resultado(
      api.logada.GET('/api/v1/relatorios/perfil/cobrancas/', {
        params: { query: { antes, limite: POR_PAGINA } },
      }),
    ),
  )
}

export function useEventosDoPerfil(de: PerfilDe, primeira: Pagina<EventoDoPerfil>) {
  const api = useApi()
  return useComPaginasSeguintes([de, 'eventos'], primeira, (antes) =>
    resultado(
      api.logada.GET('/api/v1/relatorios/perfil/eventos/', {
        params: { query: { antes, limite: POR_PAGINA } },
      }),
    ),
  )
}
