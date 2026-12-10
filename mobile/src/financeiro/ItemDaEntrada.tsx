import { router } from 'expo-router'
import { Pressable, StyleSheet } from 'react-native'

import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Selo, Texto } from '@/ui'

import type { ItemDeEntrada } from './consultas'
import { textoDaSituacaoDaEntrada, tomDaSituacaoDaEntrada } from './rotulos'

export function ItemDaEntrada({ item }: { item: ItemDeEntrada }) {
  const { tema } = useMarca()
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
    <Pressable
      testID={`entrada-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={() => router.push({ pathname: '/entrada/[id]', params: { id: item.id } })}
      style={[estilos.item, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      <Texto variante="forte">{item.origem}</Texto>
      <Texto variante="suave">{item.categoria_nome}</Texto>
      <Texto>{valor}</Texto>
      <Texto variante="suave">{data}</Texto>
      <Selo
        texto={situacao}
        tom={tomDaSituacaoDaEntrada(item.situacao)}
        rotulo={TEXTOS.seloDeSituacao(situacao)}
      />
      {devolucao && <Texto variante="suave">{TEXTOS.devolucaoVinculada}</Texto>}
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  item: {
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    gap: 4,
  },
})
