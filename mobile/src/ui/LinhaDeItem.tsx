import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { ALVO_MINIMO } from './Botao'
import { Texto } from './Texto'

export type Icone = ComponentProps<typeof Ionicons>['name']

// Uma linha de um cartão: vira botão só quando leva a algum lugar. Os textos podem vir de pessoas: só texto.
export function LinhaDeItem({
  icone,
  titulo,
  detalhe,
  valor,
  aoTocar,
  testID,
}: {
  icone: Icone
  titulo: string
  detalhe?: string
  valor?: string
  aoTocar?: () => void
  testID?: string
}) {
  const { tema } = useMarca()
  const conteudo = (
    <>
      <View
        style={[estilos.icone, { backgroundColor: tema.superficieSutil }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Ionicons name={icone} size={20} color={tema.textoDestaque} />
      </View>
      <View style={estilos.meio}>
        <Texto variante="forte">{titulo}</Texto>
        {detalhe !== undefined && <Texto variante="suave">{detalhe}</Texto>}
        {valor !== undefined && <Texto variante="forte">{valor}</Texto>}
      </View>
    </>
  )
  if (!aoTocar) {
    return (
      <View testID={testID} style={estilos.linha}>
        {conteudo}
      </View>
    )
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={[titulo, detalhe, valor].filter(Boolean).join(', ')}
      onPress={aoTocar}
      style={estilos.linha}
    >
      {conteudo}
      <Ionicons name="chevron-forward" size={18} color={tema.textoSuave} />
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: ALVO_MINIMO },
  icone: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  meio: { flex: 1, gap: 2 },
})
