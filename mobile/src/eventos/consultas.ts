// As consultas dos eventos, só em memória (ADR-025). Um 403 numa rota de eventos indica que o acesso mudou:
// as ações gerais são consultadas de novo (ADR-026).
import { useInfiniteQuery, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { dataOpcionalParaApi } from '@/formatos/data'

import { CHAVE_DAS_ACOES_DE_EVENTOS } from './acoesGerais'

export type EventoDaLista = components['schemas']['EventoItem']
export type DetalheDoEvento = components['schemas']['EventosDetalhe']
export type RegistroDoHistoricoDoEvento = components['schemas']['EventosHistorico']

export const POR_PAGINA = 20

export const SITUACOES_DO_EVENTO = [
  'EM_APROVACAO',
  'PUBLICADO',
  'RECUSADO',
  'REALIZADO',
  'CANCELADO',
] as const

export type SituacaoDoEvento = (typeof SITUACOES_DO_EVENTO)[number]

export interface FiltrosEventos {
  situacao: SituacaoDoEvento | null
  categoriaId: string | null
  de: string
  ate: string
}

export const SEM_FILTROS_EVENTOS: FiltrosEventos = { situacao: null, categoriaId: null, de: '', ate: '' }

const SEM_ATUALIZACAO_AUTOMATICA = {
  retry: false,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const

export function aoRecusarAcessoEventos(cliente: QueryClient, erro: unknown): void {
  if (erro instanceof ErroDaApi && erro.status === 403) {
    void cliente.invalidateQueries({ queryKey: CHAVE_DAS_ACOES_DE_EVENTOS })
  }
}

export async function daAreaDeEventos<T>(cliente: QueryClient, pedido: Promise<T>): Promise<T> {
  try {
    return await pedido
  } catch (erro) {
    aoRecusarAcessoEventos(cliente, erro)
    throw erro
  }
}

/** Os publicados e realizados do mês ("AAAA-MM"), como a API devolve (RN-021). */
export function useCalendario(mes: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['eventos', 'calendario', mes],
    queryFn: () =>
      daAreaDeEventos(
        cliente,
        resultado(api.logada.GET('/api/v1/eventos/calendario/', { params: { query: { mes } } })),
      ),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

function filtrosParaApi(filtros: FiltrosEventos) {
  return { ...filtros, de: dataOpcionalParaApi(filtros.de), ate: dataOpcionalParaApi(filtros.ate) }
}

/** Todos os eventos, em qualquer situação, 20 por vez, com o cursor `antes` igual ao ID do último. */
export function useEventos(filtros: FiltrosEventos) {
  const api = useApi()
  const cliente = useQueryClient()
  const paraApi = filtrosParaApi(filtros)
  return useInfiniteQuery({
    queryKey: ['eventos', 'lista', paraApi],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      daAreaDeEventos(
        cliente,
        resultado(
          api.logada.GET('/api/v1/eventos/', {
            params: {
              query: {
                limite: POR_PAGINA,
                ...(pageParam ? { antes: pageParam } : {}),
                ...(paraApi.situacao ? { situacao: paraApi.situacao } : {}),
                ...(paraApi.categoriaId ? { categoria_id: paraApi.categoriaId } : {}),
                ...(paraApi.de ? { de: paraApi.de } : {}),
                ...(paraApi.ate ? { ate: paraApi.ate } : {}),
              },
            },
          }),
        ),
      ),
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

/** Cada troca de filtro recomeça a lista: só a consulta em tela fica até a nova chegar. */
export function useTrocarFiltrosEventos(
  atuais: FiltrosEventos,
  definir: (novos: FiltrosEventos) => void,
): (novos: FiltrosEventos) => void {
  const cliente = useQueryClient()
  return (novos) => {
    const atual = JSON.stringify(['eventos', 'lista', filtrosParaApi(atuais)])
    cliente.removeQueries({
      queryKey: ['eventos', 'lista'],
      predicate: (consulta) => JSON.stringify(consulta.queryKey) !== atual,
    })
    definir(novos)
  }
}

/** As categorias de evento ativas, para o filtro. */
export function useCategoriasDeEvento(habilitada: boolean) {
  const api = useApi()
  const cliente = useQueryClient()
  return useQuery({
    queryKey: ['eventos', 'categorias'],
    queryFn: () => daAreaDeEventos(cliente, resultado(api.logada.GET('/api/v1/eventos/categorias/'))),
    enabled: habilitada,
    ...SEM_ATUALIZACAO_AUTOMATICA,
  })
}

