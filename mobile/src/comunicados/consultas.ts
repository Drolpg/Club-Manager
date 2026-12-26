// Consultas e sincronização em memória do feed e dos comunicados (ADR-025). Um 403 reconsulta as ações
// gerais da comunicação pela mesma rotina da área de documentos (ADR-026).
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { aoRecusarAcessoAosDocumentos, daAreaDeDocumentos } from '@/documentos/consultas'

export type Comunicado = components['schemas']['Comunicado']
export type PaginaDoFeed = components['schemas']['PaginaDoFeed']
export type PaginaDeComunicados = components['schemas']['PaginaDeComunicados']
export type ReacoesDoComunicado = components['schemas']['Reacoes']
export type ComentarioDoComunicado = components['schemas']['Comentario']
export type PaginaDeComentarios = components['schemas']['PaginaDeComentarios']

export const POR_PAGINA = 20

export const CHAVE_DO_FEED = ['comunicacao', 'feed'] as const
export const CHAVE_DOS_DESPUBLICADOS = ['comunicacao', 'despublicados'] as const
export const chaveDoDetalheDoComunicado = (id: string) =>
  ['comunicacao', 'comunicados', 'detalhe', id] as const
export const chaveDosComentariosDoComunicado = (id: string) =>
  ['comunicacao', 'comunicados', 'comentarios', id] as const

const SEM_ATUALIZACAO_AUTOMATICA = {
  retry: false,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const

export type TipoDeComunicado = 'COMUNICADO' | 'PAUTA'
export const TIPOS_DE_COMUNICADO: readonly TipoDeComunicado[] = ['COMUNICADO', 'PAUTA']

export interface FiltrosDoFeed {
  tipo: TipoDeComunicado | null
  busca: string
}

export const SEM_FILTROS_DO_FEED: FiltrosDoFeed = { tipo: null, busca: '' }

function filtrosDoFeedParaApi({ tipo, busca }: FiltrosDoFeed) {
  return { ...(tipo ? { tipo } : {}), ...(busca ? { busca } : {}) }
}

/** O feed: fixados só na primeira página e os demais de 20 em 20 com o cursor `antes` (RF-096, RN-014). */
export function useFeed(filtros: FiltrosDoFeed) {
  const api = useApi()
  const cliente = useQueryClient()
  const paraApi = filtrosDoFeedParaApi(filtros)
  return useInfiniteQuery({
    queryKey: [...CHAVE_DO_FEED, paraApi],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      daAreaDeDocumentos(
        cliente,
        resultado(
          api.logada.GET('/api/v1/comunicacao/comunicados/', {
            params: {
              query: {
                limite: POR_PAGINA,
                ...(pageParam ? { antes: pageParam } : {}),
                ...paraApi,
              },
            },
          }),
        ),
      ),
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

/** Cada troca de filtro recomeça o feed: só a consulta em tela fica até a nova chegar. */
export function useTrocarFiltrosDoFeed(
  atuais: FiltrosDoFeed,
  definir: (novos: FiltrosDoFeed) => void,
): (novos: FiltrosDoFeed) => void {
  const cliente = useQueryClient()
  return (novos) => {
    const atual = JSON.stringify([...CHAVE_DO_FEED, filtrosDoFeedParaApi(atuais)])
    cliente.removeQueries({
      // A mesma lista pode estar aberta em outra aba: a consulta dela fica.
      type: 'inactive',
      queryKey: CHAVE_DO_FEED,
      predicate: (consulta) => JSON.stringify(consulta.queryKey) !== atual,
    })
    definir(novos)
  }
}

/** O detalhe do comunicado, com as reações, os documentos vinculados e o campo `acoes` (RF-167). */
export function useDetalheDoComunicado(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: chaveDoDetalheDoComunicado(id),
    queryFn: () =>
      daAreaDeDocumentos(
        cliente,
        resultado(
          api.logada.GET('/api/v1/comunicacao/comunicados/{comunicado_id}/', {
            params: { path: { comunicado_id: id } },
          }),
        ),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

/** Os despublicados que o usuário pode ver, do mais novo ao mais antigo, com o cursor `antes` (RF-137). */
export function useDespublicados() {
  const api = useApi()
  const cliente = useQueryClient()
  return useInfiniteQuery({
    queryKey: CHAVE_DOS_DESPUBLICADOS,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      daAreaDeDocumentos(
        cliente,
        resultado(
          api.logada.GET('/api/v1/comunicacao/comunicados/despublicados/', {
            params: { query: { limite: POR_PAGINA, ...(pageParam ? { antes: pageParam } : {}) } },
          }),
        ),
      ),
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

/** Num 403 reconsulta as ações gerais; num 422 a situação mudou, e o comunicado é consultado de novo. */
export function aoFalharNoComunicado(cliente: QueryClient, comunicadoId: string, erro: unknown): void {
  aoRecusarAcessoAosDocumentos(cliente, erro)
  if (erro instanceof ErroDaApi && erro.status === 422) {
    void cliente.invalidateQueries({ queryKey: chaveDoDetalheDoComunicado(comunicadoId) })
  }
}

/** Os comentários, do mais antigo ao mais novo, de 20 em 20 com o cursor `depois` (RF-136). */
export function useComentarios(comunicadoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useInfiniteQuery({
    queryKey: chaveDosComentariosDoComunicado(comunicadoId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      daAreaDeDocumentos(
        cliente,
        resultado(
          api.logada.GET('/api/v1/comunicacao/comunicados/{comunicado_id}/comentarios/', {
            params: {
              path: { comunicado_id: comunicadoId },
              query: { limite: POR_PAGINA, ...(pageParam ? { depois: pageParam } : {}) },
            },
          }),
        ),
      ),
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

/** Num 403 reconsulta as ações gerais; num 422 a situação do comentário mudou, e a lista é consultada. */
export function aoFalharNoComentario(cliente: QueryClient, comunicadoId: string, erro: unknown): void {
  aoRecusarAcessoAosDocumentos(cliente, erro)
  if (erro instanceof ErroDaApi && erro.status === 422) {
    void cliente.invalidateQueries({ queryKey: chaveDosComentariosDoComunicado(comunicadoId) })
  }
}

function substituirNaLista(itens: Comunicado[], atualizado: Comunicado): Comunicado[] {
  return itens.map((item) => (item.id === atualizado.id ? atualizado : item))
}

/** Grava o detalhe devolvido, substitui o item nas páginas e invalida o feed e os despublicados. */
export function aoAtualizarComunicado(cliente: QueryClient, atualizado: Comunicado): void {
  cliente.setQueryData(chaveDoDetalheDoComunicado(atualizado.id), atualizado)
  cliente.setQueriesData<InfiniteData<PaginaDoFeed>>({ queryKey: CHAVE_DO_FEED }, (atual) =>
    atual
      ? {
          ...atual,
          pages: atual.pages.map((pagina) => ({
            ...pagina,
            fixados: substituirNaLista(pagina.fixados, atualizado),
            itens: substituirNaLista(pagina.itens, atualizado),
          })),
        }
      : atual,
  )
  cliente.setQueriesData<InfiniteData<PaginaDeComunicados>>({ queryKey: CHAVE_DOS_DESPUBLICADOS }, (atual) =>
    atual
      ? {
          ...atual,
          pages: atual.pages.map((pagina) => ({
            ...pagina,
            itens: substituirNaLista(pagina.itens, atualizado),
          })),
        }
      : atual,
  )
  void cliente.invalidateQueries({ queryKey: CHAVE_DO_FEED })
  void cliente.invalidateQueries({ queryKey: CHAVE_DOS_DESPUBLICADOS })
}

function trocarReacoesDoItem(
  itens: Comunicado[],
  comunicadoId: string,
  reacoes: ReacoesDoComunicado,
): Comunicado[] {
  return itens.map((item) =>
    item.id === comunicadoId
      ? { ...item, reacoes: { ...item.reacoes, contagem: reacoes.contagem, minha: reacoes.minha } }
      : item,
  )
}

/** Atualiza as reações no detalhe e nas contagens do feed sem recarregar a lista inteira. */
export function aoReagir(cliente: QueryClient, comunicadoId: string, reacoes: ReacoesDoComunicado): void {
  cliente.setQueryData<Comunicado>(chaveDoDetalheDoComunicado(comunicadoId), (atual) =>
    atual ? { ...atual, reacoes } : atual,
  )
  cliente.setQueriesData<InfiniteData<PaginaDoFeed>>({ queryKey: CHAVE_DO_FEED }, (atual) =>
    atual
      ? {
          ...atual,
          pages: atual.pages.map((pagina) => ({
            ...pagina,
            fixados: trocarReacoesDoItem(pagina.fixados, comunicadoId, reacoes),
            itens: trocarReacoesDoItem(pagina.itens, comunicadoId, reacoes),
          })),
        }
      : atual,
  )
}

/** Invalida os comentários, o detalhe e o feed para o total de comentários acompanhar. */
export function aoMudarComentarios(cliente: QueryClient, comunicadoId: string): void {
  void cliente.invalidateQueries({ queryKey: chaveDosComentariosDoComunicado(comunicadoId) })
  void cliente.invalidateQueries({ queryKey: chaveDoDetalheDoComunicado(comunicadoId) })
  void cliente.invalidateQueries({ queryKey: CHAVE_DO_FEED })
}

/** Substitui o comentário editado, ocultado ou reexibido nas páginas já carregadas. */
export function aoAtualizarComentario(
  cliente: QueryClient,
  comunicadoId: string,
  comentario: ComentarioDoComunicado,
): void {
  cliente.setQueriesData<InfiniteData<PaginaDeComentarios>>(
    { queryKey: chaveDosComentariosDoComunicado(comunicadoId) },
    (atual) =>
      atual
        ? {
            ...atual,
            pages: atual.pages.map((pagina) => ({
              ...pagina,
              itens: pagina.itens.map((item) => (item.id === comentario.id ? comentario : item)),
            })),
          }
        : atual,
  )
}
