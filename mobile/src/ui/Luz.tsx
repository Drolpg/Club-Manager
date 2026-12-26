import { useId } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'

export interface Foco {
  cor: string
  cx: number
  cy: number
  rx: number
  ry: number
  // A fração do raio em que a luz se apaga.
  alcance: number
}

// A luz da cor do clube, só desenho: fora da leitura e do toque. A API garante o contraste (RNF-21) para as
// elipses e os respiros de `Tela` e `Destaque`: mudar um deles pede refazer a conta dela.
export function Luz({ fundo, focos, testID }: { fundo: string; focos: readonly Foco[]; testID?: string }) {
  const id = useId()
  return (
    <View
      testID={testID}
      style={[StyleSheet.absoluteFill, { backgroundColor: fundo }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width="100%" height="100%">
        <Defs>
          {focos.map(({ cor, cx, cy, rx, ry, alcance }, indice) => (
            <RadialGradient
              key={indice}
              id={`${id}-${indice}`}
              gradientUnits="userSpaceOnUse"
              cx={cx}
              cy={cy}
              rx={rx}
              ry={ry}
            >
              <Stop offset="0" stopColor={cor} stopOpacity={1} />
              <Stop offset={alcance} stopColor={cor} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {focos.map((_, indice) => (
          <Rect key={indice} width="100%" height="100%" fill={`url(#${id}-${indice})`} />
        ))}
      </Svg>
    </View>
  )
}
