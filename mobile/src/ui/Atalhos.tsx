import Ionicons from '@expo/vector-icons/Ionicons'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { ALVO_MINIMO } from './Botao'
import type { Icone } from './LinhaDeItem'
import { Texto } from './Texto'

export interface Atalho {
  chave: string
  rotulo: string
  icone: Icone
  aoTocar: () => void
}

// Em 360 dp, "Documentos" não cabe em quatro colunas acima de 1,1, nem em duas acima de 1,6 (RNF-21).
const FONTE_MEDIA = 1.1
const FONTE_GRANDE = 1.6

// Recebe a lista já decidida por quem chama: aqui não há permissão nem ordem.
export function Atalhos({ itens }: { itens: readonly Atalho[] }) {
  const { tema } = useMarca()
  const { fontScale } = useWindowDimensions()
  if (itens.length === 0) return null
  return (
    <View testID="atalhos" style={estilos.atalhos}>
      {itens.map((item) => (
        <Pressable
          key={item.chave}
          testID={`atalho-${item.chave}`}
          accessibilityRole="button"
          accessibilityLabel={item.rotulo}
          onPress={item.aoTocar}
          style={[
            estilos.atalho,
            fontScale > FONTE_GRANDE
              ? estilos.umaColuna
              : fontScale > FONTE_MEDIA
                ? estilos.duasColunas
                : estilos.emLinha,
            { backgroundColor: tema.superficie, borderColor: tema.borda },
          ]}
        >
          <Ionicons name={item.icone} size={22} color={tema.textoDestaque} />
          <Texto
            variante="suave"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[estilos.rotulo, { color: tema.texto }]}
          >
            {item.rotulo}
          </Texto>
        </Pressable>
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({
  atalhos: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  atalho: {
    minHeight: ALVO_MINIMO + 24,
    minWidth: ALVO_MINIMO,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 10,
  },
  emLinha: { flexGrow: 1, flexBasis: 0 },
  duasColunas: { flexGrow: 1, flexBasis: '46%' },
  umaColuna: { flexGrow: 1, flexBasis: '100%' },
  rotulo: { alignSelf: 'stretch', textAlign: 'center', fontSize: 12 },
})
