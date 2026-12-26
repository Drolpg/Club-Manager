import { router } from 'expo-router'

import { dataDaApi, diaEMesDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { dataCurta, diaCurto } from '@/notificacoes/caixa'
import { TEXTOS } from '@/textos'
import { LinhaDeRegistro } from '@/ui'

import type { ItemDeCobranca } from './consultas'
import { textoDaSituacaoDaCobranca, tomDaSituacaoDaCobranca } from './rotulos'

// "venceu" só quando a API diz que está atrasada: comparar a data com hoje seria decidir no app (RNF-16).
// O que está em validação mostra o dia do envio, e a paga, o do pagamento, quando a API os manda.
function dataCurtaDoItem(item: ItemDeCobranca): string {
  const { situacao, vencimento, pagamento_registrado_em: enviado, data_pagamento: pago } = item
  if (situacao === 'EM_VALIDACAO' && enviado) return TEXTOS.enviadoDia(diaCurto(enviado))
  if (situacao === 'PAGA' && pago) return diaEMesDaApi(pago)
  const dia = diaEMesDaApi(vencimento)
  if (situacao === 'ATRASADA') return TEXTOS.venceuDia(dia)
  return situacao === 'ABERTA' ? TEXTOS.venceDia(dia) : dia
}

// A leitura diz o vencimento e, com pagamento, também a data dele.
function datasLidas(item: ItemDeCobranca): string[] {
  const { situacao, vencimento, pagamento_registrado_em: enviado, data_pagamento: pago } = item
  const data = dataDaApi(vencimento)
  const datas = [situacao === 'ATRASADA' ? TEXTOS.venceuEm(data) : TEXTOS.venceEm(data)]
  if (situacao === 'EM_VALIDACAO' && enviado) datas.push(TEXTOS.enviadoEm(dataCurta(enviado)))
  if (situacao === 'PAGA' && pago) datas.push(TEXTOS.pagoEm(dataDaApi(pago)))
  return datas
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
    ...datasLidas(item),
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
        [item.categoria_nome, ` · ${dataCurtaDoItem(item)}`],
      ]}
      valor={valor}
      selos={[{ texto: situacao, tom: tomDaSituacaoDaCobranca(item.situacao) }]}
    />
  )
}
