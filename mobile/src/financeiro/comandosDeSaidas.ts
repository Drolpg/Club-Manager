// Comandos da saída (RF-165): o app envia o que foi preenchido e a API decide quem pode e se a situação
// permite (RNF-16). Com comprovante, vai multipart; sem ele, JSON (o envio do recurso vai sempre multipart).
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import type { components } from '@/api/esquema'
import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'
import { parteDoComprovante, type ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'

import { aoRecusarAcessoFinanceiro } from './consultas'
import { chaveDoDetalheSaida } from './consultasDeSaidas'
import { leuOutro } from './decisaoSobreOLido'

export type PedidoDaSaida =
  | {
      acao: 'enviar_recurso'
      valor: string
      complementoId: string | null
      comprovante: ComprovanteEscolhido | null
    }
  | { acao: 'prestar_contas'; valor: string; descricao: string; comprovante: ComprovanteEscolhido | null }
  | {
      acao: 'devolver_sobra'
      valor: string
      data: string | null
      evidenciaTexto: string
      comprovante: ComprovanteEscolhido | null
    }
  | { acao: 'devolver_prestacao'; motivoId: string; texto: string; prestacaoId: string | undefined }
  | { acao: 'liquidar'; justificativa: string; prestacaoId: string | undefined }
  | { acao: 'estornar'; motivoId: string; justificativa: string }
  | {
      acao: 'pedir_complemento'
      itens: { descricao: string; valor: string }[]
      descricao: string
      cotacaoId: string | null
      aprovadorIndicadoId: string | null
    }

/** Campos de texto e, se houver, a parte do arquivo, compatível com o fetch do SDK 58 (bytes() do File). */
function multipart(campos: Record<string, string>, comprovante: ComprovanteEscolhido | null): FormData {
  const dados = new FormData()
  for (const [campo, valor] of Object.entries(campos)) dados.append(campo, valor)
  if (comprovante) dados.append('comprovante', parteDoComprovante(comprovante) as unknown as Blob)
  return dados
}

export function useComandoDaSaida(id: string) {
  const api = useApi()
  const comChave = useChaveDeEnvio()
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
        case 'devolver_sobra': {
          const { valor, data, evidenciaTexto, comprovante } = pedido
          if (!comprovante) {
            // A data vazia vai nula e a API usa a de hoje; a origem fica no padrão da API.
            const corpo = { valor, data, evidencia_texto: evidenciaTexto }
            return comChave([id, pedido], (header) =>
              resultado(
                api.logada.POST('/api/v1/financeiro/saidas/{saida_id}/devolucoes/', {
                  params: { ...params, header },
                  body: corpo as components['schemas']['RegistrarDevolucaoSaidaRequest'],
                }),
              ),
            )
          }
          // O FormData não carrega nulo: sem data, o campo fica de fora e a API aplica o mesmo padrão.
          const campos = { valor, evidencia_texto: evidenciaTexto, ...(data ? { data } : {}) }
          return comChave([id, pedido], (header) =>
            resultado(
              api.logada.POST('/api/v1/financeiro/saidas/{saida_id}/devolucoes/', {
                params: { ...params, header },
                body: { valor, origem: '', evidencia_texto: evidenciaTexto },
                bodySerializer: () => multipart(campos, comprovante),
              }),
            ),
          )
        }
        case 'devolver_prestacao':
          return resultado(
            api.logada.POST('/api/v1/financeiro/saidas/{saida_id}/devolver-prestacao/', {
              params,
              body: {
                motivo_id: pedido.motivoId,
                texto: pedido.texto,
                ...(pedido.prestacaoId && { prestacao_id: pedido.prestacaoId }),
              },
            }),
          )
        case 'liquidar':
          return resultado(
            api.logada.POST('/api/v1/financeiro/saidas/{saida_id}/liquidar/', {
              params,
              body: {
                justificativa: pedido.justificativa,
                ...(pedido.prestacaoId && { prestacao_id: pedido.prestacaoId }),
              },
            }),
          )
        case 'pedir_complemento':
          return comChave([id, pedido], (header) =>
            resultado(
              api.logada.POST('/api/v1/financeiro/saidas/{saida_id}/complementos/', {
                params: { ...params, header },
                body: {
                  itens: pedido.itens,
                  descricao: pedido.descricao,
                  cotacao_id: pedido.cotacaoId,
                  ...(pedido.aprovadorIndicadoId
                    ? { aprovador_indicado_id: pedido.aprovadorIndicadoId }
                    : {}),
                },
              }),
            ),
          )
        case 'estornar':
          return resultado(
            api.logada.POST('/api/v1/financeiro/saidas/{saida_id}/estornar/', {
              params,
              body: { motivo_id: pedido.motivoId, justificativa: pedido.justificativa },
            }),
          )
      }
    },
    // O envio inicial inicia a execução da solicitação e a liquidação a encerra: as aprovações também mudam.
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['financeiro'] })
      void cliente.invalidateQueries({ queryKey: ['aprovacoes'] })
    },
    onError: async (erro) => {
      aoRecusarAcessoFinanceiro(cliente, erro)
      const queryKey = chaveDoDetalheSaida(id)
      if (erro instanceof ErroDaApi && erro.status === 422) void cliente.invalidateQueries({ queryKey })
      // O comando só termina, e fecha a decisão, com o item novo já na tela.
      if (leuOutro(erro)) await cliente.invalidateQueries({ queryKey })
    },
  })
}
