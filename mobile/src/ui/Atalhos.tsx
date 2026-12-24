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

// Acima deste tamanho de fonte, os rótulos não cabem em quatro colunas: ficam duas (RNF-21).
const FONTE_GRANDE = 1.3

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
            fontScale > FONTE_GRANDE ? estilos.duasColunas : estilos.emLinha,
            { backgroundColor: tema.superficie, borderColor: tema.borda },
          ]}
        >
          <Ionicons name={item.icone} size={22} color={tema.textoDestaque} />
          <Texto variante="suave" style={[estilos.rotulo, { color: tema.texto }]}>
            {item.rotulo}
          </Texto>
        </Pressable>
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({
  atalhos: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  atalho: {
    minHeight: ALVO_MINIMO + 24,
    minWidth: ALVO_MINIMO,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  emLinha: { flexGrow: 1, flexBasis: 0 },
  duasColunas: { flexGrow: 1, flexBasis: '46%' },
  rotulo: { textAlign: 'center' },
})
