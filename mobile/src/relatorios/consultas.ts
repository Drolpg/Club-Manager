// As consultas dos relatórios, só em memória (ADR-025). Os tipos, as situações e os botões de cada pedido
// são os que a API informa (ADR-026).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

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

export function usePedir() {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (corpo: NovoPedido) =>
      resultado(api.logada.POST('/api/v1/relatorios/pedidos/', { body: corpo })),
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
