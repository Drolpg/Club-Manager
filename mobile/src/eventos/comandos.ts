// Os comandos dos eventos: o app envia o que foi preenchido, e a API confere quem pode, a situação e os
// campos (RNF-16). Depois de cada um, o que ele muda é consultado de novo.
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'

import {
  aoRecusarAcessoEventos,
  chaveDoDetalheDoEvento,
  chaveDoHistoricoDoEvento,
  type DetalheDoEvento,
} from './consultas'
import type { corpoDoEvento } from './FormularioDoEvento'

export type RespostaDePresenca = 'VOU' | 'NAO_VOU'

/** "Vou" ou "Não vou" (RF-129): o quadro devolvido entra no detalhe, e o histórico é consultado de novo. */
export function useResponderPresenca(eventoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (resposta: RespostaDePresenca) =>
      resultado(
        api.logada.POST('/api/v1/eventos/{evento_id}/presenca/', {
          params: { path: { evento_id: eventoId } },
          body: { resposta },
        }),
      ),
    onSuccess: (presencas) => {
      cliente.setQueryData<DetalheDoEvento>(chaveDoDetalheDoEvento(eventoId), (atual) =>
        atual ? { ...atual, presencas } : atual,
      )
      void cliente.invalidateQueries({ queryKey: chaveDoHistoricoDoEvento(eventoId) })
    },
    onError: (erro) => aoRecusarAcessoEventos(cliente, erro),
  })
}

type CorpoDoEvento = ReturnType<typeof corpoDoEvento>

interface PedidoDeProposta {
  corpo: CorpoDoEvento
  aprovadorIndicadoId: string | null
}

/** Propor um evento (RF-085): a solicitação nova entra na fila de quem decide. */
export function usePropor() {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ corpo, aprovadorIndicadoId }: PedidoDeProposta) =>
      comChave(['evento', corpo, aprovadorIndicadoId], (header) =>
        resultado(
          api.logada.POST('/api/v1/eventos/', {
            params: { header },
            body: {
              ...corpo,
              ...(aprovadorIndicadoId ? { aprovador_indicado_id: aprovadorIndicadoId } : {}),
            } as components['schemas']['PropostaRequest'],
          }),
        ),
      ),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['eventos'] })
      void cliente.invalidateQueries({ queryKey: ['aprovacoes'] })
    },
    onError: (erro) => aoRecusarAcessoEventos(cliente, erro),
  })
}

/** Editar o evento (RF-089): uma nova versão vai ao motor, e o evento pode sair do calendário. */
export function useEditar(eventoId: string) {
  const api = useApi()
  const comChave = useChaveDeEnvio({ soOUltimo: true })
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: ({ corpo, justificativa }: { corpo: CorpoDoEvento; justificativa: string }) =>
      comChave(['edicao', eventoId, corpo, justificativa], (header) =>
        resultado(
          api.logada.POST('/api/v1/eventos/{evento_id}/editar/', {
            params: { path: { evento_id: eventoId }, header },
            body: { ...corpo, justificativa } as components['schemas']['EventosEdicaoRequest'],
          }),
        ),
      ),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['eventos'] })
      void cliente.invalidateQueries({ queryKey: ['aprovacoes'] })
    },
    onError: (erro) => aoRecusarAcessoEventos(cliente, erro),
  })
}

export type PedidoDoEvento =
  | { acao: 'reabrir'; justificativa: string }
  | { acao: 'confirmar_realizacao'; data: string | null; motivo: string }
  | { acao: 'cancelar'; motivo: string }

function enviarPedido(api: ReturnType<typeof useApi>, eventoId: string, pedido: PedidoDoEvento) {
  const params = { path: { evento_id: eventoId } }
  if (pedido.acao === 'reabrir') {
    return resultado(
      api.logada.POST('/api/v1/eventos/{evento_id}/reabrir/', {
        params,
        body: { justificativa: pedido.justificativa },
      }),
    )
  }
  if (pedido.acao === 'confirmar_realizacao') {
    return resultado(
      api.logada.POST('/api/v1/eventos/{evento_id}/realizar/', {
        params,
        body: { data: pedido.data, motivo: pedido.motivo },
      }),
    )
  }
  return resultado(
    api.logada.POST('/api/v1/eventos/{evento_id}/cancelar/', { params, body: { motivo: pedido.motivo } }),
  )
}

/**
 * Reabrir, confirmar a realização e cancelar (RF-089, RF-092, RF-093). Depois do sucesso, o evento, as
 * solicitações ligadas e, no cancelamento, o orçamento e a saída são consultados de novo; um 422 consulta o
 * detalhe de novo, e um 403 as ações gerais.
 */
export function useComandoDoEvento(eventoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (pedido: PedidoDoEvento) => enviarPedido(api, eventoId, pedido),
    onSuccess: (_resposta, pedido) => {
      void cliente.invalidateQueries({ queryKey: ['eventos'] })
      void cliente.invalidateQueries({ queryKey: ['aprovacoes'] })
      if (pedido.acao === 'cancelar') void cliente.invalidateQueries({ queryKey: ['financeiro'] })
    },
    onError: (erro) => {
      aoRecusarAcessoEventos(cliente, erro)
      if (erro instanceof ErroDaApi && erro.status === 422) {
        void cliente.invalidateQueries({ queryKey: chaveDoDetalheDoEvento(eventoId) })
      }
    },
  })
}

export interface PedidoDeOrcamento {
  descricao: string
  categoriaId: string | null
  setorId: string | null
  itens: { descricao: string; valor: string }[]
  cotacaoId: string | null
  aprovadorIndicadoId: string | null
}

/**
 * Abrir o orçamento do evento (RF-086): uma solicitação de gasto ligada ao evento. A cotação já foi enviada
 * antes, à parte; categoria e setor não escolhidos ficam fora do corpo, e a API responde no campo.
 */
export function useAbrirOrcamento(eventoId: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (pedido: PedidoDeOrcamento) =>
      resultado(
        api.logada.POST('/api/v1/eventos/{evento_id}/orcamento/', {
          params: { path: { evento_id: eventoId } },
          body: {
            descricao: pedido.descricao,
            ...(pedido.categoriaId ? { categoria_id: pedido.categoriaId } : {}),
            ...(pedido.setorId ? { setor_id: pedido.setorId } : {}),
            itens: pedido.itens,
            cotacao_id: pedido.cotacaoId,
            ...(pedido.aprovadorIndicadoId ? { aprovador_indicado_id: pedido.aprovadorIndicadoId } : {}),
          } as components['schemas']['OrcamentoEntradaRequest'],
        }),
      ),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['eventos'] })
      void cliente.invalidateQueries({ queryKey: ['aprovacoes'] })
      void cliente.invalidateQueries({ queryKey: ['financeiro'] })
    },
    onError: (erro) => {
      aoRecusarAcessoEventos(cliente, erro)
      if (erro instanceof ErroDaApi && erro.status === 422) {
        void cliente.invalidateQueries({ queryKey: chaveDoDetalheDoEvento(eventoId) })
      }
    },
  })
}
