// O pedido de gasto: o app envia o que foi preenchido, e a API confere quem pode, os campos, os itens e a
// indicação do aprovador (RF-073, RNF-16). A cotação já foi enviada antes, à parte.
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'

import { aoRecusarAcessoFinanceiro } from './consultas'

export interface PedidoDeGasto {
  descricao: string
  categoriaId: string | null
  setorId: string | null
  itens: { descricao: string; valor: string }[]
  cotacaoId: string | null
  aprovadorIndicadoId: string | null
}

export function usePedirGasto() {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (pedido: PedidoDeGasto) => {
      // Categoria e setor não escolhidos ficam fora do corpo: a API responde que o campo é obrigatório.
      const corpo = {
        descricao: pedido.descricao,
        ...(pedido.categoriaId ? { categoria_id: pedido.categoriaId } : {}),
        ...(pedido.setorId ? { setor_id: pedido.setorId } : {}),
        itens: pedido.itens,
        cotacao_id: pedido.cotacaoId,
        ...(pedido.aprovadorIndicadoId ? { aprovador_indicado_id: pedido.aprovadorIndicadoId } : {}),
      }
      return comChave(['gasto', pedido], (header) =>
        resultado(
          api.logada.POST('/api/v1/financeiro/gastos/', {
            params: { header },
            body: corpo as components['schemas']['NovaSolicitacaoGastoRequest'],
          }),
        ),
      )
    },
    // A fila, as saídas e o caixa mudam (com a auto-aprovação, a saída nasce na hora).
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['aprovacoes'] })
      void cliente.invalidateQueries({ queryKey: ['financeiro'] })
    },
    onError: (erro) => aoRecusarAcessoFinanceiro(cliente, erro),
  })
}
