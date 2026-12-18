import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { textoDaSituacaoDoDocumento } from '@/documentos/rotulos'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Selo, Texto } from '@/ui'

import type { Comunicado } from './consultas'
import { linhaDasContagens, linhaDoComunicado, totalDeComentarios } from './rotulos'
import { TextoLivre } from './TextoLivre'

// Um comunicado ou pauta tocável no feed: mostra o resumo, o começo do texto, os documentos vinculados e as
// contagens como texto; reagir e comentar ficam no detalhe (RF-167, RNF-21).
export function ItemDoComunicado({
  item,
  despublicado = false,
}: {
  item: Comunicado
  despublicado?: boolean
}) {
  const { tema } = useMarca()
  const resumo = linhaDoComunicado(item)
  const contagens = linhaDasContagens(item.reacoes.contagem)
  const comentarios = totalDeComentarios(item.total_de_comentarios)
  // Na lista de despublicados o motivo toma o lugar das contagens.
  const aviso = item.despublicado
    ? TEXTOS.despublicadoPor(item.despublicado.por?.nome ?? TEXTOS.alguem, item.despublicado.motivo)
    : ''
  const fim = despublicado ? [aviso] : [comentarios, contagens]

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.titulo, resumo, ...fim].join(', ')}
      onPress={() => router.push({ pathname: '/comunicado/[id]', params: { id: item.id } })}
      style={[estilos.item, { borderColor: tema.borda }]}
      testID={`comunicado-${item.id}`}
    >
      <TextoLivre variante="forte">{item.titulo}</TextoLivre>
      <Texto variante="suave">{resumo}</Texto>
      <TextoLivre numberOfLines={6}>{item.texto}</TextoLivre>
      {item.documentos.length > 0 && (
        <View style={estilos.documentos}>
          {item.documentos.map((documento) => (
            <View key={documento.id} style={estilos.documento}>
              <TextoLivre>{documento.titulo}</TextoLivre>
              {documento.situacao === 'ARQUIVADO' && (
                <Selo texto={textoDaSituacaoDoDocumento('ARQUIVADO')} tom="neutro" />
              )}
            </View>
          ))}
        </View>
      )}
      {despublicado ? (
        <TextoLivre variante="suave">{aviso}</TextoLivre>
      ) : (
        <>
          <Texto variante="suave">{contagens}</Texto>
          <Texto variante="suave">{comentarios}</Texto>
        </>
      )}
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  item: { minHeight: ALVO_MINIMO, borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  documentos: { gap: 4, marginTop: 2 },
  documento: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
})
