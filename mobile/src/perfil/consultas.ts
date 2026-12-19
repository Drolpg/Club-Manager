// As consultas do perfil, só em memória (ADR-025). "Meu perfil" não chama rota com o ID de outra pessoa
// (RF-100, RN-008). O de outro usuário é do admin, fica registrado na auditoria e por isso só é pedido quando
// a pessoa manda: nunca sozinho, no foco ou na volta da rede (RF-101, RF-142).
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

/** De quem é o perfil mostrado: o próprio ou o de um usuário. */
export type PerfilDe = 'proprio' | { usuarioId: string }

const chaveDe = (de: PerfilDe) => (de === 'proprio' ? de : de.usuarioId)

/** O de outro usuário só é pedido com "confirmado", depois do aviso. */
export function usePerfil(de: PerfilDe, confirmado = true) {
  const api = useApi()
  const deOutro =
    de === 'proprio'
      ? { staleTime: 0 }
      : { staleTime: Infinity, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false }
  return useQuery({
    queryKey: ['relatorios', 'perfil', chaveDe(de)],
    queryFn: () =>
      de === 'proprio'
        ? resultado(api.logada.GET('/api/v1/relatorios/perfil/'))
        : resultado(
            api.logada.GET('/api/v1/relatorios/perfil/{usuario_id}/', {
              params: { path: { usuario_id: de.usuarioId } },
            }),
          ),
    enabled: confirmado,
    retry: false,
    ...deOutro,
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
  return useComPaginasSeguintes([chaveDe(de), 'cobrancas'], primeira, (antes) => {
    const query = { antes, limite: POR_PAGINA }
    return de === 'proprio'
      ? resultado(api.logada.GET('/api/v1/relatorios/perfil/cobrancas/', { params: { query } }))
      : resultado(
          api.logada.GET('/api/v1/relatorios/perfil/{usuario_id}/cobrancas/', {
            params: { path: { usuario_id: de.usuarioId }, query },
          }),
        )
  })
}

export function useEventosDoPerfil(de: PerfilDe, primeira: Pagina<EventoDoPerfil>) {
  const api = useApi()
  return useComPaginasSeguintes([chaveDe(de), 'eventos'], primeira, (antes) => {
    const query = { antes, limite: POR_PAGINA }
    return de === 'proprio'
      ? resultado(api.logada.GET('/api/v1/relatorios/perfil/eventos/', { params: { query } }))
      : resultado(
          api.logada.GET('/api/v1/relatorios/perfil/{usuario_id}/eventos/', {
            params: { path: { usuario_id: de.usuarioId }, query },
          }),
        )
  })
}
