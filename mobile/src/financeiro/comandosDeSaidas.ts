// Comandos da saída (RF-165): o app envia o que foi preenchido e a API decide quem pode e se a situação
// permite (RNF-16). Com comprovante, vai multipart; sem ele, JSON (o envio do recurso vai sempre multipart).
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'
import { parteDoComprovante, type ComprovanteEscolhido } from '@/arquivos/comprovantes'

import { aoRecusarAcessoFinanceiro } from './consultas'
import { chaveDoDetalheSaida } from './consultasDeSaidas'

export type PedidoDaSaida =
  | {
      acao: 'enviar_recurso'
      valor: string
      complementoId: string | null
      comprovante: ComprovanteEscolhido | null
    }
  | { acao: 'prestar_contas'; valor: string; descricao: string; comprovante: ComprovanteEscolhido | null }

/** Campos de texto e, se houver, a parte do arquivo, compatível com o fetch do SDK 58 (bytes() do File). */
function multipart(campos: Record<string, string>, comprovante: ComprovanteEscolhido | null): FormData {
  const dados = new FormData()
  for (const [campo, valor] of Object.entries(campos)) dados.append(campo, valor)
  if (comprovante) dados.append('comprovante', parteDoComprovante(comprovante) as unknown as Blob)
  return dados
}

export function useComandoDaSaida(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  const params = { path: { saida_id: id } }

  return useMutation({
    mutationFn: (pedido: PedidoDaSaida): Promise<unknown> => {
      switch (pedido.acao) {
        case 'enviar_recurso': {
          const campos = {
            valor: pedido.valor,
            ...(pedido.complementoId ? { complemento_id: pedido.complementoId } : {}),
          }
          return resultado(
            api.logada.POST('/api/v1/financeiro/saidas/{saida_id}/envios/', {
              params,
              body: { valor: pedido.valor },
              bodySerializer: () => multipart(campos, pedido.comprovante),
            }),
          )
        }
        case 'prestar_contas': {
          const corpo = { valor: pedido.valor, descricao: pedido.descricao }
          if (!pedido.comprovante) {
            return resultado(
              api.logada.POST('/api/v1/financeiro/saidas/{saida_id}/prestacoes/', { params, body: corpo }),
            )
          }
          const comprovante = pedido.comprovante
          return resultado(
            api.logada.POST('/api/v1/financeiro/saidas/{saida_id}/prestacoes/', {
              params,
              body: corpo,
              bodySerializer: () => multipart(corpo, comprovante),
            }),
          )
        }
      }
    },
    // O envio inicial inicia a execução da solicitação e a liquidação a encerra: as aprovações também mudam.
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['financeiro'] })
      void cliente.invalidateQueries({ queryKey: ['aprovacoes'] })
    },
    onError: (erro) => {
      aoRecusarAcessoFinanceiro(cliente, erro)
      if (erro instanceof ErroDaApi && erro.status === 422) {
        void cliente.invalidateQueries({ queryKey: chaveDoDetalheSaida(id) })
      }
    },
  })
}
