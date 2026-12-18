import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Selo, Texto } from '@/ui'

import type { DocumentoDaLista } from './consultas'
import { origemDoDocumento, textoDaSituacaoDoDocumento, textoDoTipo } from './rotulos'

// Um documento ou ata tocável: o toque só abre o detalhe, onde ficam as versões e o arquivo.
export function ItemDoDocumento({ item }: { item: DocumentoDaLista }) {
  const { tema } = useMarca()
  const linha = TEXTOS.linhaDoDocumento(
    textoDoTipo(item.tipo),
    origemDoDocumento(item),
    item.versao_atual,
    item.enviado_por.nome,
  )
  const situacao = textoDaSituacaoDoDocumento(item.situacao)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.titulo, linha, situacao].join(', ')}
      onPress={() => router.push({ pathname: '/documento/[id]', params: { id: item.id } })}
      style={[estilos.item, { borderColor: tema.borda }]}
      testID={`documento-${item.id}`}
    >
      <Texto variante="forte">{item.titulo}</Texto>
      <Texto variante="suave">{linha}</Texto>
      {item.descricao ? <Texto>{item.descricao}</Texto> : null}
      <View>
        <Selo texto={situacao} tom={item.situacao === 'ARQUIVADO' ? 'neutro' : 'ok'} />
      </View>
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  item: { minHeight: ALVO_MINIMO, borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
})
