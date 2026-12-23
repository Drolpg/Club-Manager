// As consultas dos relatórios, só em memória (ADR-025). Os tipos, as situações e os botões de cada pedido
// são os que a API informa (ADR-026).
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'
import { useConectado } from '@/rede/conexao'

export type TipoDeRelatorio = components['schemas']['TipoDeRelatorio']
export type PedidoDeRelatorio = components['schemas']['PedidoDeRelatorio']
export type NovoPedido = components['schemas']['PedirRelatorioRequest']

export const CHAVE_DOS_TIPOS = ['relatorios', 'tipos'] as const
export const CHAVE_DOS_PEDIDOS = ['relatorios', 'pedidos'] as const

export function useTipos() {
  const api = useApi()
  return useQuery({
    queryKey: CHAVE_DOS_TIPOS,
    queryFn: () => resultado(api.logada.GET('/api/v1/relatorios/tipos/')),
    retry: false,
    staleTime: 0,
  })
}

const POR_PAGINA = 20
const INTERVALO_DO_ACOMPANHAMENTO = 3000

const emAndamento = (pedido: PedidoDeRelatorio) =>
  pedido.situacao === 'NA_FILA' || pedido.situacao === 'GERANDO'

// Só se acompanha com a tela em foco e com rede; em segundo plano o intervalo do TanStack Query não roda.
function usePodeAcompanhar(): boolean {
  const [emFoco, definirEmFoco] = useState(true)
  useFocusEffect(
    useCallback(() => {
      definirEmFoco(true)
      return () => definirEmFoco(false)
    }, []),
  )
  return useConectado() && emFoco
}

// Os próprios pedidos, do mais novo para o mais antigo. Enquanto houver um em andamento, todas as páginas
// carregadas são consultadas de novo, para a lista não perder nem repetir item.
export function usePedidos() {
  const api = useApi()
  const acompanhar = usePodeAcompanhar()
  return useInfiniteQuery({
    queryKey: CHAVE_DOS_PEDIDOS,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      resultado(
        api.logada.GET('/api/v1/relatorios/pedidos/', {
          params: { query: { limite: POR_PAGINA, ...(pageParam ? { antes: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (ultima) => (ultima.tem_mais ? (ultima.itens.at(-1)?.id ?? null) : null),
    retry: false,
    staleTime: 0,
    refetchInterval: (consulta) =>
      acompanhar && consulta.state.data?.pages.some((pagina) => pagina.itens.some(emAndamento))
        ? INTERVALO_DO_ACOMPANHAMENTO
        : false,
  })
}

// O pedido apontado por um aviso, que pode já não estar na primeira página. A API confere o dono.
export function usePedido(id: string) {
  const api = useApi()
  const acompanhar = usePodeAcompanhar()
  return useQuery({
    queryKey: [...CHAVE_DOS_PEDIDOS, 'um', id],
    queryFn: () =>
      resultado(
        api.logada.GET('/api/v1/relatorios/pedidos/{pedido_id}/', { params: { path: { pedido_id: id } } }),
      ),
    retry: false,
    staleTime: 0,
    refetchInterval: (consulta) =>
      acompanhar && consulta.state.data && emAndamento(consulta.state.data)
        ? INTERVALO_DO_ACOMPANHAMENTO
        : false,
  })
}

// Repetir é do servidor: o app não converte os parâmetros guardados (RNF-16).
export function useRepetir(pedidoId: string) {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () =>
      comChave(['repetir', pedidoId], (header) =>
        resultado(
          api.logada.POST('/api/v1/relatorios/pedidos/{pedido_id}/repetir/', {
            params: { path: { pedido_id: pedidoId }, header },
          }),
        ),
      ),
    networkMode: 'always',
    onSuccess: () => void cliente.invalidateQueries({ queryKey: CHAVE_DOS_PEDIDOS }),
    onError: (erro) => {
      if (erro instanceof ErroDaApi && erro.status === 403) {
        void cliente.invalidateQueries({ queryKey: CHAVE_DOS_PEDIDOS })
        void cliente.invalidateQueries({ queryKey: CHAVE_DOS_TIPOS })
      }
    },
  })
}

export function usePedir() {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (corpo: NovoPedido) =>
      comChave(['relatorio', corpo], (header) =>
        resultado(
          api.logada.POST('/api/v1/relatorios/pedidos/', { params: { header }, body: corpo }),
        ),
      ),
    // Sem rede falha na hora: nada fica em fila para depois.
    networkMode: 'always',
    onSuccess: () => void cliente.invalidateQueries({ queryKey: CHAVE_DOS_PEDIDOS }),
    // Uma recusa indica que o acesso mudou: os tipos são perguntados de novo (ADR-026).
    onError: (erro) => {
      if (erro instanceof ErroDaApi && erro.status === 403) {
        void cliente.invalidateQueries({ queryKey: CHAVE_DOS_TIPOS })
      }
    },
  })
}
