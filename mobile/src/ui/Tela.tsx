import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useMarca } from '@/marca/ProvedorDeMarca'

export function Tela({ children, testID }: { children: ReactNode; testID?: string }) {
  const { tema } = useMarca()
  return (
    <SafeAreaView testID={testID} style={[estilos.tela, { backgroundColor: tema.fundo }]}>
      {children}
    </SafeAreaView>
  )
}

const estilos = StyleSheet.create({ tela: { flex: 1 } })
