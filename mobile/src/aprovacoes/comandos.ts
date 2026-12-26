// Os comandos sobre uma solicitação: o app envia o que o usuário preencheu, e a API confere quem pode e a
// situação (RNF-16). Depois de cada um, tudo o que mostra solicitações é consultado de novo.
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

import { aoRecusarAcesso, chaveDoDetalhe, chaveDoHistorico } from './consultas'

export type Acao = 'aprovar' | 'contestar' | 'recusar' | 'retirar' | 'reabrir' | 'cancelar'

export const ACOES_NO_APP: readonly string[] = [
  'aprovar',
  'contestar',
  'recusar',
  'retirar',
  'reabrir',
  'cancelar',
]

// Reenviar e editar mudam o conteúdo, que é do formulário do módulo dono do tipo: no app, só o gasto tem
// formulário; os demais conteúdos continuam pelo site.
export const ACOES_NO_SITE: readonly string[] = ['reenviar', 'editar']
export type AcaoDaVersao = 'reenviar' | 'editar'

type Esquemas = components['schemas']

export type Pedido =
  | { acao: 'aprovar' | 'recusar'; corpo: Esquemas['DecisaoRequest'] }
  | { acao: 'contestar'; corpo: Esquemas['ContestacaoRequest'] }
  | { acao: 'reabrir'; corpo: Esquemas['ReaberturaRequest'] }
  | { acao: 'cancelar'; corpo: Esquemas['CancelamentoRequest'] }
  | { acao: 'retirar' }

// O que mudou o pedido também está no histórico: os dois são buscados juntos. A espera é só pelo detalhe.
function buscarDeNovo(cliente: QueryClient, id: string): Promise<void> {
  void cliente.invalidateQueries({ queryKey: chaveDoHistorico(id) })
  return cliente.invalidateQueries({ queryKey: chaveDoDetalhe(id) })
}

export function useComando(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (pedido: Pedido) => {
      const params = { path: { solicitacao_id: id } }
      const raiz = '/api/v1/aprovacoes/solicitacoes/{solicitacao_id}'
      switch (pedido.acao) {
        case 'aprovar':
          return resultado(api.logada.POST(`${raiz}/aprovar/`, { params, body: pedido.corpo }))
        case 'recusar':
          return resultado(api.logada.POST(`${raiz}/recusar/`, { params, body: pedido.corpo }))
        case 'contestar':
          return resultado(api.logada.POST(`${raiz}/contestar/`, { params, body: pedido.corpo }))
        case 'reabrir':
          return resultado(api.logada.POST(`${raiz}/reabrir/`, { params, body: pedido.corpo }))
        case 'cancelar':
          return resultado(api.logada.POST(`${raiz}/cancelar/`, { params, body: pedido.corpo }))
        case 'retirar':
          return resultado(api.logada.POST(`${raiz}/retirar/`, { params }))
      }
    },
    // A decisão muda as outras áreas: o gasto aprovado abre uma saída, o evento muda de situação e o painel
    // muda de números.
    onSuccess: () => {
      for (const queryKey of [['aprovacoes'], ['financeiro'], ['eventos'], ['relatorios', 'painel']]) {
        void cliente.invalidateQueries({ queryKey })
      }
    },
    onError: async (erro) => {
      aoRecusarAcesso(cliente, erro)
      if (!(erro instanceof ErroDaApi)) return
      if (erro.status === 422) void buscarDeNovo(cliente, id)
      // A versão lida já não é a atual: o comando só termina, e libera a tela, com a versão nova nela.
      if (erro.codigo === 'VERSAO_DESATUALIZADA') {
        void cliente.invalidateQueries({ queryKey: ['aprovacoes', 'fila'] })
        await buscarDeNovo(cliente, id)
      }
    },
  })
}

export interface NovaVersao {
  acao: AcaoDaVersao
  conteudo: Record<string, unknown>
  justificativa: string
}

/**
 * Reenviar ou editar com o conteúdo do formulário do gasto (RF-039, RF-041). Editar uma aprovada cancela a
 * saída aberta dela na API: as saídas também são consultadas de novo.
 */
export function useNovaVersaoDoGasto(id: string) {
  const api = useApi()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (pedido: NovaVersao) => {
      const params = { path: { solicitacao_id: id } }
      if (pedido.acao === 'reenviar') {
        return resultado(
          api.logada.POST('/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/reenviar/', {
            params,
            body: { conteudo: pedido.conteudo },
          }),
        )
      }
      return resultado(
        api.logada.POST('/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/editar/', {
          params,
          body: { conteudo: pedido.conteudo, justificativa: pedido.justificativa },
        }),
      )
    },
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['aprovacoes'] })
      void cliente.invalidateQueries({ queryKey: ['financeiro'] })
    },
    onError: (erro) => {
      aoRecusarAcesso(cliente, erro)
      if (erro instanceof ErroDaApi && erro.status === 422) void buscarDeNovo(cliente, id)
    },
  })
}
