import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Selo, Texto } from '@/ui'

import type { ComentarioDoComunicado } from './consultas'
import { linhaDoComentario } from './rotulos'
import { TextoLivre } from './TextoLivre'

// Um comentário como a API devolve: autor, data, "editado", o selo "Oculto" com o motivo e o texto, só como
// texto (RNF-07). Um comentário oculto só chega ao autor e a quem gerencia: a API decide.
export function ItemDoComentario({ comentario }: { comentario: ComentarioDoComunicado }) {
  const oculto = comentario.situacao === 'OCULTO'
  const motivo = comentario.oculto?.motivo ?? ''
  return (
    <View style={estilos.item} testID={`comentario-${comentario.id}`}>
      <Texto variante="suave">{linhaDoComentario(comentario)}</Texto>
      {oculto && <Selo texto={TEXTOS.oculto} tom="aviso" />}
      <TextoLivre>{comentario.texto}</TextoLivre>
      {oculto && motivo !== '' && (
        <TextoLivre variante="suave">{TEXTOS.motivoDoComentario(motivo)}</TextoLivre>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({ item: { gap: 4 } })
