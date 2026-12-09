// Comandos do módulo financeiro sobre cobranças (RNF-16): o app envia apenas o que foi preenchido,
// incluindo envio multipart de comprovante (RF-170), e a API confere permissão, formato e transições.
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { parteDoComprovante, type ComprovanteEscolhido } from '@/arquivos/comprovantes'

import { aoRecusarAcessoFinanceiro, chaveDoDetalheCobranca } from './consultas'

type Esquemas = components['schemas']

export type PedidoDaCobranca =
  | {
      acao: 'registrar_pagamento'
      forma: 'COMPROVANTE'
      data_pagamento: string
      comprovante: ComprovanteEscolhido
    }
  | {
      acao: 'registrar_pagamento'
      forma: 'EM_MAO'
      data_pagamento: string
      recebedor_id: string
    }
  | { acao: 'questionar'; corpo: Esquemas['QuestionarCobrancaRequest'] }
  | { acao: 'justificar_divida'; corpo: Esquemas['JustificarDividaRequest'] }

export function useComandoDaCobranca(id: string) {
  const api = useApi()
  const cliente = useQueryClient()

  return useMutation({
    mutationFn: (pedido: PedidoDaCobranca) => {
      const params = { path: { cobranca_id: id } }
      const raiz = '/api/v1/financeiro/cobrancas/{cobranca_id}'
      switch (pedido.acao) {
        case 'registrar_pagamento': {
          if (pedido.forma === 'COMPROVANTE') {
            const corpo = {
              forma: 'COMPROVANTE' as const,
              data_pagamento: pedido.data_pagamento,
            }
            return resultado(
              api.logada.POST(`${raiz}/pagamentos/`, {
                params,
                body: corpo,
                bodySerializer: () => {
                  const dados = new FormData()
                  dados.append('forma', 'COMPROVANTE')
                  dados.append('data_pagamento', pedido.data_pagamento)
                  // Parte compatível com o fetch do Expo SDK 58: name, type e bytes() do File.
                  dados.append('comprovante', parteDoComprovante(pedido.comprovante) as unknown as Blob)
                  return dados
                },
              }),
            )
          }
          return resultado(
            api.logada.POST(`${raiz}/pagamentos/`, {
              params,
              body: {
                forma: 'EM_MAO',
                data_pagamento: pedido.data_pagamento,
                recebedor_id: pedido.recebedor_id,
              },
            }),
          )
        }
        case 'questionar':
          return resultado(api.logada.POST(`${raiz}/questionar/`, { params, body: pedido.corpo }))
        case 'justificar_divida':
          return resultado(api.logada.POST(`${raiz}/justificar-divida/`, { params, body: pedido.corpo }))
      }
    },
    onSuccess: () => void cliente.invalidateQueries({ queryKey: ['financeiro'] }),
    onError: (erro) => {
      aoRecusarAcessoFinanceiro(cliente, erro)
      if (erro instanceof ErroDaApi && erro.status === 422) {
        void cliente.invalidateQueries({ queryKey: chaveDoDetalheCobranca(id) })
      }
    },
  })
}
