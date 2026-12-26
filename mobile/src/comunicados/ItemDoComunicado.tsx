import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { textoDaSituacaoDoDocumento } from '@/documentos/rotulos'
import { TEXTOS } from '@/textos'
import { CartaoTocavel, Selo, Texto } from '@/ui'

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
  const resumo = linhaDoComunicado(item)
  const contagens = linhaDasContagens(item.reacoes.contagem)
  const comentarios = totalDeComentarios(item.total_de_comentarios)
  // Na lista de despublicados o motivo toma o lugar das contagens.
  const aviso = item.despublicado
    ? TEXTOS.despublicadoPor(item.despublicado.por?.nome ?? TEXTOS.alguem, item.despublicado.motivo)
    : ''
  const fim = despublicado ? [aviso] : [comentarios, contagens]

  return (
    <CartaoTocavel
      rotulo={[item.titulo, resumo, ...fim].join(', ')}
      aoTocar={() => router.push({ pathname: '/comunicado/[id]', params: { id: item.id } })}
      testID={`comunicado-${item.id}`}
    >
      <View>
        <TextoLivre variante="subtitulo">{item.titulo}</TextoLivre>
        <Texto variante="suave">{resumo}</Texto>
      </View>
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
        <View>
          <Texto variante="suave">{contagens}</Texto>
          <Texto variante="suave">{comentarios}</Texto>
        </View>
      )}
    </CartaoTocavel>
  )
}

const estilos = StyleSheet.create({
  documentos: { gap: 4 },
  documento: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
})
