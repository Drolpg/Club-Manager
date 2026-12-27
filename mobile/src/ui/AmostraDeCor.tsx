import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { ehCor } from '@/marca/tema'

/** Uma bolinha com a cor (#RRGGBB), só como desenho: quem a usa diz por escrito de que ela é. */
export function AmostraDeCor({ cor, testID }: { cor: string; testID?: string }) {
  const { tema } = useMarca()
  if (!ehCor(cor)) return null
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[estilos.amostra, { backgroundColor: cor, borderColor: tema.bordaCampo }]}
    />
  )
}

const estilos = StyleSheet.create({
  amostra: { width: 22, height: 22, borderRadius: 11, borderWidth: 1 },
})
