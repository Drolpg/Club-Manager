// Quem decide sobre um pagamento, um questionamento ou uma prestação decide sobre o que leu. O app manda o ID
// dele, e a API recusa se outro já entrou no lugar.
import { useState } from 'react'

import { ErroDaApi } from '@/api/erros'

import type { DetalheDaCobranca } from './consultas'
import type { DetalheDaSaida } from './consultasDeSaidas'

const DESATUALIZADO = [
  'PAGAMENTO_DESATUALIZADO',
  'QUESTIONAMENTO_DESATUALIZADO',
  'PRESTACAO_DESATUALIZADA',
]

/** O item lido já não é o atual: a decisão fecha, e a pessoa confere o novo antes de decidir. */
export function leuOutro(erro: unknown): boolean {
  return erro instanceof ErroDaApi && DESATUALIZADO.includes(erro.codigo)
}

/**
 * O valor de quando o formulário abriu. O detalhe pode ser atualizado por trás dele: seguir o ID novo diria à
 * API que a pessoa conferiu o que ela não leu.
 */
export function useAoAbrir<Valor>(valor: Valor): Valor {
  const [inicial] = useState(valor)
  return inicial
}

export const pagamentoAValidar = (detalhe: DetalheDaCobranca) =>
  detalhe.pagamentos.find(({ situacao }) => situacao === 'EM_VALIDACAO')?.id

export const questionamentoAberto = (detalhe: DetalheDaCobranca) =>
  detalhe.questionamentos.find(({ situacao }) => situacao === 'ABERTO')?.id

export const prestacaoAConferir = (detalhe: DetalheDaSaida) =>
  detalhe.prestacoes.find(({ situacao }) => situacao === 'VIGENTE')?.id
