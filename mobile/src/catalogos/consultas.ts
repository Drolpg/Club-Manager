// As listas completas dos catálogos do clube, para quem os mantém (RF-169).
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useCallback } from 'react'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'

const DA_GESTAO = { retry: false, staleTime: 0 } as const

export function useTiposDeDecisao() {
  const api = useApi()
  return useQuery({
    queryKey: ['aprovacoes', 'tipos-de-decisao'],
    queryFn: () => resultado(api.logada.GET('/api/v1/aprovacoes/tipos-de-decisao/')),
    ...DA_GESTAO,
  })
}

export function useTodosOsMotivos() {
  const api = useApi()
  return useQuery({
    queryKey: ['aprovacoes', 'motivos', 'todos'],
    queryFn: () =>
      resultado(api.logada.GET('/api/v1/aprovacoes/motivos/', { params: { query: { todos: true } } })),
    ...DA_GESTAO,
  })
}

export function useTodasAsCategoriasFinanceiras() {
  const api = useApi()
  return useQuery({
    queryKey: ['financeiro', 'categorias', 'todas'],
    queryFn: () =>
      resultado(api.logada.GET('/api/v1/financeiro/categorias/', { params: { query: { todas: true } } })),
    ...DA_GESTAO,
  })
}

export function useTodasAsChavesPix() {
  const api = useApi()
  return useQuery({
    queryKey: ['financeiro', 'chaves-pix', 'todas'],
    queryFn: () =>
      resultado(api.logada.GET('/api/v1/financeiro/chaves-pix/', { params: { query: { todas: true } } })),
    ...DA_GESTAO,
  })
}

/** As categorias de evento e de documento têm a mesma forma, em módulos diferentes. */
export type TipoDeCategoria = 'eventos' | 'documentos'

export function useTodasAsCategorias(tipo: TipoDeCategoria) {
  const api = useApi()
  const todas = { params: { query: { todas: true } } }
  return useQuery({
    queryKey: [tipo === 'eventos' ? 'eventos' : 'comunicacao', 'categorias', 'todas'],
    queryFn: () =>
      resultado(
        tipo === 'eventos'
          ? api.logada.GET('/api/v1/eventos/categorias/', todas)
          : api.logada.GET('/api/v1/comunicacao/categorias/', todas),
      ),
    ...DA_GESTAO,
  })
}

/** Uma recusa indica que o acesso mudou: só as ações daquele módulo são perguntadas de novo. */
export function useAoRecusarDoModulo(chave: QueryKey): (erro: unknown) => void {
  const cliente = useQueryClient()
  return useCallback(
    (erro: unknown) => {
      if (erro instanceof ErroDaApi && erro.status === 403) {
        void cliente.invalidateQueries({ queryKey: chave })
      }
    },
    [cliente, chave],
  )
}
