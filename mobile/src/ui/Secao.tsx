import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { Cartao } from './Cartao'
import { Texto } from './Texto'

export function Secao({
  titulo,
  tipo,
  testID,
  children,
}: {
  titulo: string
  tipo?: 'normal' | 'linhas'
  /** O do cartão. */
  testID?: string
  children: ReactNode
}) {
  return (
    <View style={estilos.secao}>
      <Texto variante="subtitulo" accessibilityRole="header">
        {titulo}
      </Texto>
      <Cartao tipo={tipo} testID={testID}>
        {children}
      </Cartao>
    </View>
  )
}

export function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={estilos.linha}>
      <Texto variante="suave">{rotulo}</Texto>
      <Texto>{valor}</Texto>
    </View>
  )
}

const estilos = StyleSheet.create({
  secao: { alignSelf: 'stretch', gap: 10 },
  linha: { gap: 2 },
})
