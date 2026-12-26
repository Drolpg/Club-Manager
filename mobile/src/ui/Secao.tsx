import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { Cartao } from './Cartao'
import { ComInformacao, type Explicacao } from './IconeDeInformacao'
import { Texto } from './Texto'

export function Secao({
  titulo,
  informacao,
  tipo,
  testID,
  children,
}: {
  titulo: string
  /** O que o título quer dizer, atrás do ícone ao lado dele. */
  informacao?: Explicacao
  tipo?: 'normal' | 'linhas'
  /** O do cartão. */
  testID?: string
  children: ReactNode
}) {
  return (
    <View style={estilos.secao}>
      <ComInformacao informacao={informacao}>
        <Texto variante="subtitulo" accessibilityRole="header">
          {titulo}
        </Texto>
      </ComInformacao>
      <Cartao tipo={tipo} testID={testID}>
        {children}
      </Cartao>
    </View>
  )
}

export function Linha({
  rotulo,
  valor,
  informacao,
}: {
  rotulo: string
  valor: string
  informacao?: Explicacao
}) {
  return (
    <View style={estilos.linha}>
      <ComInformacao informacao={informacao}>
        <Texto variante="suave">{rotulo}</Texto>
      </ComInformacao>
      <Texto>{valor}</Texto>
    </View>
  )
}

const estilos = StyleSheet.create({
  secao: { alignSelf: 'stretch', gap: 10 },
  linha: { gap: 2 },
})
