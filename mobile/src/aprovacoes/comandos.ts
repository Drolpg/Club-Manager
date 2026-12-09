// Os comandos sobre uma solicitação: o app envia o que o usuário preencheu, e a API confere quem pode e a
// situação (RNF-16). Depois de cada um, tudo o que mostra solicitações é consultado de novo.
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { resultado } from '@/api/cliente'
import { ErroDaApi } from '@/api/erros'
import type { components } from '@/api/esquema'
import { useApi } from '@/api/ProvedorDaApi'

import { aoRecusarAcesso, chaveDoDetalhe } from './consultas'

export type Acao = 'aprovar' | 'contestar' | 'recusar' | 'retirar' | 'reabrir' | 'cancelar'

export const ACOES_NO_APP: readonly string[] = [
  'aprovar',
  'contestar',
  'recusar',
  'retirar',
  'reabrir',
  'cancelar',
]

// Reenviar e editar mudam o conteúdo, que é do formulário do módulo dono do tipo; no app, ainda pelo site.
export const ACOES_NO_SITE: readonly string[] = ['reenviar', 'editar']

type Esquemas = components['schemas']

export type Pedido =
  | { acao: 'aprovar' | 'recusar'; corpo: Esquemas['DecisaoRequest'] }
  | { acao: 'contestar'; corpo: Esquemas['ContestacaoRequest'] }
  | { acao: 'reabrir'; corpo: Esquemas['ReaberturaRequest'] }
  | { acao: 'cancelar'; corpo: Esquemas['CancelamentoRequest'] }
  | { acao: 'retirar' }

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
    onSuccess: () => void cliente.invalidateQueries({ queryKey: ['aprovacoes'] }),
    onError: (erro) => {
      aoRecusarAcesso(cliente, erro)
      if (erro instanceof ErroDaApi && erro.status === 422) {
        void cliente.invalidateQueries({ queryKey: chaveDoDetalhe(id) })
      }
    },
  })
}
