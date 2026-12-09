import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Tela, Texto } from '@/ui'

function voltar() {
  if (router.canGoBack()) router.back()
  else router.navigate('/financeiro')
}

export default function DetalheDaCobrancaTela() {
  const { tema } = useMarca()
  return (
    <Tela>
      <View style={estilos.topo}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={TEXTOS.voltar}
          onPress={voltar}
          style={estilos.voltar}
          testID="cobranca-voltar"
        >
          <Ionicons name="arrow-back" size={24} color={tema.texto} />
        </Pressable>
        <Texto variante="titulo" accessibilityRole="header" style={estilos.titulo}>
          {TEXTOS.cobrancaTitulo}
        </Texto>
      </View>
      <View style={estilos.conteudo}>
        <Texto variante="suave">{TEXTOS.carregando}</Texto>
      </View>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 16 },
  voltar: { minWidth: ALVO_MINIMO, minHeight: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1 },
  conteudo: { padding: 24, gap: 12 },
})
