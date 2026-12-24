import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'

// O lugar do destaque e de dois cartões enquanto não há dado: sem número falso nem zero.
export function Esqueleto() {
  const { tema } = useMarca()
  const bloco = { backgroundColor: tema.superficieSutil }
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={TEXTOS.carregando}
      style={estilos.esqueleto}
    >
      <View style={[estilos.destaque, bloco]} />
      <View style={[estilos.cartao, bloco]} />
      <View style={[estilos.cartao, bloco]} />
    </View>
  )
}

const estilos = StyleSheet.create({
  esqueleto: { alignSelf: 'stretch', gap: 16 },
  destaque: { height: 140, borderRadius: 22 },
  cartao: { height: 72, borderRadius: 22 },
})
