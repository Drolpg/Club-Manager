import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Texto } from '@/ui'

import type { Comunicado } from './consultas'
import { linhaDoComunicado } from './rotulos'
import { TextoLivre } from './TextoLivre'

// Os dados do comunicado como a API devolve (o título fica no topo da tela): a data recortada do texto, o
// aviso de despublicado com o motivo e o texto inteiro, só como texto (RNF-07).
export function CabecalhoDoComunicado({ comunicado }: { comunicado: Comunicado }) {
  return (
    <View style={estilos.cabecalho} testID="comunicado-cabecalho">
      <Texto variante="suave">{linhaDoComunicado(comunicado)}</Texto>
      {comunicado.despublicado && (
        <TextoLivre variante="forte" testID="comunicado-despublicado">
          {TEXTOS.despublicadoPor(
            comunicado.despublicado.por?.nome ?? TEXTOS.alguem,
            comunicado.despublicado.motivo,
          )}
        </TextoLivre>
      )}
      <TextoLivre testID="comunicado-texto">{comunicado.texto}</TextoLivre>
    </View>
  )
}

const estilos = StyleSheet.create({ cabecalho: { gap: 8 } })
