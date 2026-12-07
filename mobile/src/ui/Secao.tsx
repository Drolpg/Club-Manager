import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { Texto } from './Texto'

export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  const { tema } = useMarca()
  return (
    <View style={estilos.secao}>
      <Texto variante="subtitulo" accessibilityRole="header">
        {titulo}
      </Texto>
      <View style={[estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]}>
        {children}
      </View>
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
  secao: { gap: 8 },
  cartao: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 12 },
  linha: { gap: 2 },
})
