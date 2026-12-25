// Comandos do módulo financeiro sobre cobranças e entradas (RNF-16): o app envia apenas o que foi
// preenchido, incluindo envio multipart de comprovante (RF-170), e a API confere permissão, formato e
// transições.
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'
import { parteDoComprovante, type ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useChaveDeEnvio } from '@/envio/useChaveDeEnvio'

import { aoRecusarAcessoFinanceiro, chaveDoDetalheCobranca, chaveDoDetalheEntrada } from './consultas'
import { leuOutro } from './decisaoSobreOLido'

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
  | { acao: 'validar_pagamento'; corpo: Esquemas['DecidirPagamentoRequest'] }
  | { acao: 'rejeitar_pagamento'; corpo: Esquemas['DecidirPagamentoRequest'] }
  | { acao: 'decidir_questionamento'; corpo: Esquemas['DecidirQuestionamentoRequest'] }
  | { acao: 'isentar'; corpo: Esquemas['IsentarCobrancaRequest'] }
  | { acao: 'cancelar'; corpo: Esquemas['CancelarCobrancaRequest'] }
  | { acao: 'perdoar'; corpo: Esquemas['DecidirDividaRequest'] }
  | { acao: 'renegociar'; corpo: Esquemas['RenegociarDividaRequest'] }
  | { acao: 'manter_divida'; corpo: Esquemas['DecidirDividaRequest'] }
  | { acao: 'estornar'; corpo: Esquemas['RegistrarEstornoRequest'] }

// A próxima cobrança em destaque e os totais do "Início" vêm do painel.
function atualizarCobrancas(cliente: QueryClient) {
  void cliente.invalidateQueries({ queryKey: ['financeiro'] })
  void cliente.invalidateQueries({ queryKey: ['relatorios', 'painel'] })
}

export function useComandoDaCobranca(id: string) {
  const api = useApi()
  const cliente = useQueryClient()

  return useMutation({
    mutationFn: async (pedido: PedidoDaCobranca): Promise<unknown> => {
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
        case 'validar_pagamento':
          return resultado(api.logada.POST(`${raiz}/validar-pagamento/`, { params, body: pedido.corpo }))
        case 'rejeitar_pagamento':
          return resultado(api.logada.POST(`${raiz}/rejeitar-pagamento/`, { params, body: pedido.corpo }))
        case 'decidir_questionamento':
          return resultado(
            api.logada.POST(`${raiz}/questionamento/decidir/`, { params, body: pedido.corpo }),
          )
        case 'isentar':
          return resultado(api.logada.POST(`${raiz}/isentar/`, { params, body: pedido.corpo }))
        case 'cancelar':
          return resultado(api.logada.POST(`${raiz}/cancelar/`, { params, body: pedido.corpo }))
        case 'perdoar':
          return resultado(api.logada.POST(`${raiz}/perdoar/`, { params, body: pedido.corpo }))
        case 'renegociar':
          return resultado(api.logada.POST(`${raiz}/renegociar/`, { params, body: pedido.corpo }))
        case 'manter_divida':
          return resultado(api.logada.POST(`${raiz}/manter-divida/`, { params, body: pedido.corpo }))
        case 'estornar':
          return resultado(api.logada.POST(`${raiz}/estornar/`, { params, body: pedido.corpo }))
      }
    },
    onSuccess: () => atualizarCobrancas(cliente),
    onError: async (erro) => {
      aoRecusarAcessoFinanceiro(cliente, erro)
      const queryKey = chaveDoDetalheCobranca(id)
      if (erro instanceof ErroDaApi && erro.status === 422) void cliente.invalidateQueries({ queryKey })
      // O comando só termina, e fecha a decisão, com o item novo já na tela.
      if (leuOutro(erro)) await cliente.invalidateQueries({ queryKey })
    },
  })
}

export function useCriarCobranca() {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()

  return useMutation({
    mutationFn: (corpo: Esquemas['NovaCobrancaRequest']) =>
      comChave(['cobranca', corpo], (header) =>
        resultado(
          api.logada.POST('/api/v1/financeiro/cobrancas/', { params: { header }, body: corpo }),
        ),
      ),
    onSuccess: () => atualizarCobrancas(cliente),
    onError: (erro) => aoRecusarAcessoFinanceiro(cliente, erro),
  })
}

export function useCriarLote() {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()

  return useMutation({
    mutationFn: (corpo: Esquemas['NovoLoteCobrancasRequest']) =>
      comChave(['lote', corpo], (header) =>
        resultado(
          api.logada.POST('/api/v1/financeiro/cobrancas/lote/', {
            params: { header },
            body: corpo,
          }),
        ),
      ),
    onSuccess: () => atualizarCobrancas(cliente),
    onError: (erro) => aoRecusarAcessoFinanceiro(cliente, erro),
  })
}

export type PedidoDaEntrada =
  | { acao: 'validar'; corpo: Esquemas['DecidirEntradaRequest'] }
  | { acao: 'rejeitar'; corpo: Esquemas['DecidirEntradaRequest'] }
  | { acao: 'estornar'; corpo: Esquemas['RegistrarEstornoRequest'] }

// Validar e rejeitar enviam { motivo_id, texto }; o estorno envia { motivo_id, justificativa } (RF-083).
export function useComandoDaEntrada(id: string) {
  const api = useApi()
  const cliente = useQueryClient()

  return useMutation({
    mutationFn: (pedido: PedidoDaEntrada): Promise<unknown> => {
      const params = { path: { entrada_id: id } }
      const raiz = '/api/v1/financeiro/entradas/{entrada_id}'
      switch (pedido.acao) {
        case 'validar':
          return resultado(api.logada.POST(`${raiz}/validar/`, { params, body: pedido.corpo }))
        case 'rejeitar':
          return resultado(api.logada.POST(`${raiz}/rejeitar/`, { params, body: pedido.corpo }))
        case 'estornar':
          return resultado(api.logada.POST(`${raiz}/estornar/`, { params, body: pedido.corpo }))
      }
    },
    onSuccess: () => void cliente.invalidateQueries({ queryKey: ['financeiro'] }),
    onError: (erro) => {
      aoRecusarAcessoFinanceiro(cliente, erro)
      if (erro instanceof ErroDaApi && erro.status === 422) {
        void cliente.invalidateQueries({ queryKey: chaveDoDetalheEntrada(id) })
      }
    },
  })
}

export interface PedidoNovaEntrada {
  corpo: Omit<Esquemas['NovaEntradaRequest'], 'comprovante'>
  comprovante: ComprovanteEscolhido | null
}

// Com comprovante, vai multipart com a parte do arquivo; sem ele, JSON. A exigência de evidência em texto
// ou comprovante é da API, que devolve o erro no campo (RF-071, RF-170).
export function useRegistrarEntrada() {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()

  return useMutation({
    mutationFn: ({ corpo, comprovante }: PedidoNovaEntrada) => {
      if (!comprovante) {
        return comChave(['entrada', corpo, comprovante], (header) =>
          resultado(
            api.logada.POST('/api/v1/financeiro/entradas/', { params: { header }, body: corpo }),
          ),
        )
      }
      return comChave(['entrada', corpo, comprovante], (header) =>
        resultado(
          api.logada.POST('/api/v1/financeiro/entradas/', {
            params: { header },
            body: corpo,
            bodySerializer: () => {
              const dados = new FormData()
              for (const [campo, valor] of Object.entries(corpo)) dados.append(campo, valor)
              // Parte compatível com o fetch do Expo SDK 58: name, type e bytes() do File.
              dados.append('comprovante', parteDoComprovante(comprovante) as unknown as Blob)
              return dados
            },
          }),
        ),
      )
    },
    onSuccess: () => void cliente.invalidateQueries({ queryKey: ['financeiro'] }),
    onError: (erro) => aoRecusarAcessoFinanceiro(cliente, erro),
  })
}

export function useCriarRecorrencia() {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (corpo: Esquemas['NovaRecorrenciaRequest']) =>
      comChave(['recorrencia', corpo], (header) =>
        resultado(
          api.logada.POST('/api/v1/financeiro/recorrencias/', { params: { header }, body: corpo }),
        ),
      ),
    onSuccess: () => void cliente.invalidateQueries({ queryKey: ['financeiro'] }),
    onError: (erro) => aoRecusarAcessoFinanceiro(cliente, erro),
  })
}

export function useEditarRecorrencia(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (corpo: Esquemas['EditarRecorrenciaRequest']) =>
      resultado(
        api.logada.POST('/api/v1/financeiro/recorrencias/{recorrencia_id}/editar/', {
          params: { path: { recorrencia_id: id } },
          body: corpo,
        }),
      ),
    onSuccess: () => void cliente.invalidateQueries({ queryKey: ['financeiro'] }),
    onError: (erro) => aoRecusarAcessoFinanceiro(cliente, erro),
  })
}

export function useDesativarRecorrencia(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () =>
      resultado(
        api.logada.POST('/api/v1/financeiro/recorrencias/{recorrencia_id}/desativar/', {
          params: { path: { recorrencia_id: id } },
        }),
      ),
    onSuccess: () => void cliente.invalidateQueries({ queryKey: ['financeiro'] }),
    onError: (erro) => aoRecusarAcessoFinanceiro(cliente, erro),
  })
}

export function useCriarSuspensao() {
  const api = useApi()
  const comChave = useChaveDeEnvio()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (corpo: Esquemas['NovaSuspensaoRequest']) =>
      comChave(['suspensao', corpo], (header) =>
        resultado(
          api.logada.POST('/api/v1/financeiro/suspensoes/', { params: { header }, body: corpo }),
        ),
      ),
    onSuccess: () => void cliente.invalidateQueries({ queryKey: ['financeiro'] }),
    onError: (erro) => aoRecusarAcessoFinanceiro(cliente, erro),
  })
}

export function useEncerrarSuspensao(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () =>
      resultado(
        api.logada.POST('/api/v1/financeiro/suspensoes/{suspensao_id}/encerrar/', {
          params: { path: { suspensao_id: id } },
        }),
      ),
    onSuccess: () => void cliente.invalidateQueries({ queryKey: ['financeiro'] }),
    onError: (erro) => aoRecusarAcessoFinanceiro(cliente, erro),
  })
}
