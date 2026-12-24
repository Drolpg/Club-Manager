import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

// A superfície sem título; com título, a Secao.
export function Cartao({ children, testID }: { children: ReactNode; testID?: string }) {
  const { tema } = useMarca()
  return (
    <View
      testID={testID}
      style={[estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      {children}
    </View>
  )
}

const estilos = StyleSheet.create({
  cartao: { alignSelf: 'stretch', borderWidth: 1, borderRadius: 22, padding: 16, gap: 12 },
})
