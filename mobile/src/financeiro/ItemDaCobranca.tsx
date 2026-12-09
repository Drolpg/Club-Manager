import { router } from 'expo-router'
import { Pressable, StyleSheet } from 'react-native'

import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Selo, Texto } from '@/ui'

import type { ItemDeCobranca } from './consultas'
import { textoDaSituacaoDaCobranca, tomDaSituacaoDaCobranca } from './rotulos'

export function ItemDaCobranca({
  item,
  mostrarDevedor,
}: {
  item: ItemDeCobranca
  mostrarDevedor: boolean
}) {
  const { tema } = useMarca()
  const situacao = textoDaSituacaoDaCobranca(item.situacao)
  const valor = reais(item.valor)
  const vencimento = TEXTOS.venceEm(dataDaApi(item.vencimento))
  // O rótulo do botão reúne todos os dados do item para o leitor de tela (RNF-21).
  const rotulo = [
    item.descricao,
    ...(mostrarDevedor ? [item.devedor.nome] : []),
    item.categoria_nome,
    valor,
    vencimento,
    TEXTOS.seloDeSituacao(situacao),
  ].join(', ')

  return (
    <Pressable
      testID={`cobranca-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={() => router.push({ pathname: '/cobranca/[id]', params: { id: item.id } })}
      style={[estilos.item, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      <Texto variante="forte">{item.descricao}</Texto>
      {mostrarDevedor && <Texto>{item.devedor.nome}</Texto>}
      <Texto variante="suave">{item.categoria_nome}</Texto>
      <Texto>{valor}</Texto>
      <Texto variante="suave">{vencimento}</Texto>
      <Selo
        texto={situacao}
        tom={tomDaSituacaoDaCobranca(item.situacao)}
        rotulo={TEXTOS.seloDeSituacao(situacao)}
      />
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
