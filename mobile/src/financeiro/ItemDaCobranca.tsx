import { router } from 'expo-router'

import { dataDaApi, diaEMesDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { LinhaDeRegistro } from '@/ui'

import type { ItemDeCobranca } from './consultas'
import { textoDaSituacaoDaCobranca, tomDaSituacaoDaCobranca } from './rotulos'

// "venceu" só quando a API diz que está atrasada: comparar a data com hoje seria decidir no app (RNF-16).
function vencimentoCurto({ situacao, vencimento }: ItemDeCobranca): string {
  const dia = diaEMesDaApi(vencimento)
  if (situacao === 'ATRASADA') return TEXTOS.venceuDia(dia)
  return situacao === 'ABERTA' ? TEXTOS.venceDia(dia) : dia
}

function vencimentoLido({ situacao, vencimento }: ItemDeCobranca): string {
  const data = dataDaApi(vencimento)
  return situacao === 'ATRASADA' ? TEXTOS.venceuEm(data) : TEXTOS.venceEm(data)
}

interface Props {
  item: ItemDeCobranca
  mostrarDevedor: boolean
  primeira: boolean
  ultima: boolean
}

export function ItemDaCobranca({ item, mostrarDevedor, primeira, ultima }: Props) {
  const situacao = textoDaSituacaoDaCobranca(item.situacao)
  const valor = reais(item.valor)
  // O rótulo do botão reúne todos os dados do item para o leitor de tela (RNF-21).
  const rotulo = [
    item.descricao,
    ...(mostrarDevedor ? [item.devedor.nome] : []),
    item.categoria_nome,
    valor,
    vencimentoLido(item),
    TEXTOS.seloDeSituacao(situacao),
  ].join(', ')

  return (
    <LinhaDeRegistro
      id={item.id}
      testID={`cobranca-${item.id}`}
      primeira={primeira}
      ultima={ultima}
      rotulo={rotulo}
      aoTocar={() => router.push({ pathname: '/cobranca/[id]', params: { id: item.id } })}
      titulo={item.descricao}
      detalhes={[
        ...(mostrarDevedor ? [[item.devedor.nome]] : []),
        [item.categoria_nome, ` · ${vencimentoCurto(item)}`],
      ]}
      valor={valor}
      selos={[{ texto: situacao, tom: tomDaSituacaoDaCobranca(item.situacao) }]}
    />
  )
}
