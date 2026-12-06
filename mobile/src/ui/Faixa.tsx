import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { Texto } from './Texto'

export function Faixa({ texto, testID }: { texto: string; testID?: string }) {
  const { tema } = useMarca()
  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      style={[estilos.faixa, { backgroundColor: tema.superficieSutil }]}
    >
      <Texto variante="forte" style={{ color: tema.aviso }}>
        {texto}
      </Texto>
    </View>
  )
}

const estilos = StyleSheet.create({ faixa: { paddingHorizontal: 16, paddingVertical: 10 } })
