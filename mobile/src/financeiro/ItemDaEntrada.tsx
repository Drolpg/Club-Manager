import { router } from 'expo-router'

import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { LinhaDeRegistro } from '@/ui'

import type { ItemDeEntrada } from './consultas'
import { textoDaSituacaoDaEntrada, tomDaSituacaoDaEntrada } from './rotulos'

export function ItemDaEntrada({
  item,
  primeira,
  ultima,
}: {
  item: ItemDeEntrada
  primeira: boolean
  ultima: boolean
}) {
  const situacao = textoDaSituacaoDaEntrada(item.situacao)
  const valor = reais(item.valor)
  const data = dataDaApi(item.data)
  const devolucao = item.tipo === 'DEVOLUCAO'
  // O rótulo do botão reúne todos os dados do item para o leitor de tela (RNF-21).
  const rotulo = [
    item.origem,
    item.categoria_nome,
    valor,
    data,
    TEXTOS.seloDeSituacao(situacao),
    ...(devolucao ? [TEXTOS.devolucaoVinculada] : []),
  ].join(', ')

  return (
    <LinhaDeRegistro
      id={item.id}
      testID={`entrada-${item.id}`}
      primeira={primeira}
      ultima={ultima}
      rotulo={rotulo}
      aoTocar={() => router.push({ pathname: '/entrada/[id]', params: { id: item.id } })}
      titulo={item.origem}
      detalhes={[
        [item.categoria_nome, ' · ', data],
        ...(devolucao ? [[TEXTOS.devolucaoVinculada]] : []),
      ]}
      valor={valor}
      selos={[{ texto: situacao, tom: tomDaSituacaoDaEntrada(item.situacao) }]}
    />
  )
}
