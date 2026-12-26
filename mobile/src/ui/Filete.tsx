import { useId } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

// O risco de luz no topo do cartão, que some nas pontas. Decorativo, como a luz.
export function Filete({ cor, testID }: { cor: string; testID?: string }) {
  const id = useId()
  return (
    <View
      testID={testID}
      style={estilos.filete}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={cor} stopOpacity={0} />
            <Stop offset="0.5" stopColor={cor} stopOpacity={1} />
            <Stop offset="1" stopColor={cor} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  )
}

const estilos = StyleSheet.create({
  filete: { position: 'absolute', top: 0, left: 24, right: 24, height: 1 },
})
