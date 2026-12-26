// O que a lista mostra de cada pedido, a partir do texto da API (RNF-16).
import { dataDaApi, dataDoInicio, horaDoInicio } from '@/formatos/data'
import { TEXTOS } from '@/textos'

import type { PedidoDeRelatorio } from './consultas'

const textos = TEXTOS.relatorios

export const textoDaSituacaoDoPedido = (situacao: string) => textos.situacoes[situacao] ?? situacao

/** "dd/mm/aaaa a dd/mm/aaaa", quando o pedido tem período. */
export function textoDoPeriodo(parametros: PedidoDeRelatorio['parametros']): string | null {
  const { de, ate, so_pendentes: soPendentes } = parametros
  if (typeof de !== 'string' || typeof ate !== 'string') return null
  const periodo = textos.periodo(dataDaApi(de), dataDaApi(ate))
  return soPendentes ? textos.comSoPendentes(periodo) : periodo
}

export const textoDoPedidoEm = (quando: string) =>
  textos.pedidoEm(dataDoInicio(quando), horaDoInicio(quando))

export const textoDoDisponivelAte = (quando: string) =>
  textos.disponivelAte(dataDoInicio(quando), horaDoInicio(quando))

/** O que distingue um pedido dos outros da lista, para os botões dele. */
export const qualPedido = ({ tipo_nome, formato, pedido_em }: PedidoDeRelatorio) =>
  `${tipo_nome} · ${formato}, ${textoDoPedidoEm(pedido_em)}`
