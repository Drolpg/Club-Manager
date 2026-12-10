import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Texto } from '@/ui'

// "Voltar" leva à tela de onde a atual foi aberta; aberta direto, leva à aba Financeiro.
export function voltarDaTela() {
  if (router.canGoBack()) router.back()
  else router.navigate('/financeiro')
}

export function TopoComVoltar({ titulo, testID }: { titulo: string; testID: string }) {
  const { tema } = useMarca()
  return (
    <View style={estilos.topo}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={TEXTOS.voltar}
        onPress={voltarDaTela}
        style={estilos.voltar}
        testID={testID}
      >
        <Ionicons name="arrow-back" size={24} color={tema.texto} />
      </Pressable>
      <Texto variante="titulo" accessibilityRole="header" style={estilos.titulo}>
        {titulo}
      </Texto>
    </View>
  )
}

const estilos = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 16 },
  voltar: { minWidth: ALVO_MINIMO, minHeight: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1 },
})
