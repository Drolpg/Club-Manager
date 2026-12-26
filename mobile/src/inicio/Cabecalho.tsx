import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { useSessao } from '@/sessao/ProvedorDeSessao'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Escudo, Texto } from '@/ui'

// O escudo, o clube, a saudação e o sino. O número de não lidas fica só no selo da aba.
export function Cabecalho() {
  const { tema, nomeDoClube } = useMarca()
  const { usuario } = useSessao()
  const circulo = [estilos.circulo, { backgroundColor: tema.cartaoSutil }]
  return (
    <View testID="inicio-cabecalho" style={estilos.cabecalho}>
      <View testID="inicio-escudo" style={circulo}>
        <Escudo tamanho={28} />
      </View>
      <View testID="inicio-cabecalho-textos" style={estilos.textos}>
        <Texto variante="suave">{nomeDoClube}</Texto>
        {usuario && <Texto variante="saudacao">{TEXTOS.saudacao(usuario.nome)}</Texto>}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={TEXTOS.painel.abrirNotificacoes}
        onPress={() => router.dismissTo('/notificacoes')}
        style={estilos.sino}
      >
        <View style={circulo}>
          <Ionicons name="notifications-outline" size={20} color={tema.textoDestaque} />
        </View>
      </Pressable>
    </View>
  )
}

const estilos = StyleSheet.create({
  cabecalho: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12 },
  circulo: {
    width: 42,
    height: 42,
    borderRadius: 21,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textos: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  sino: { minHeight: ALVO_MINIMO, minWidth: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
})
