import { useId, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { Texto } from './Texto'

// O cartão do número principal da tela. As cores vêm prontas da API, com o contraste garantido nos dois
// extremos do brilho (RNF-21): aqui nada é calculado.
export function Destaque({
  rotulo,
  valor,
  children,
  testID,
}: {
  rotulo: string
  valor?: string
  children?: ReactNode
  testID?: string
}) {
  const { tema } = useMarca()
  const brilho = useId()
  return (
    <View testID={testID} style={[estilos.caixa, { backgroundColor: tema.destaqueFundo }]}>
      <View
        testID={testID && `${testID}-luz`}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id={brilho} cx="90%" cy="0%" r="90%">
              <Stop offset="0" stopColor={tema.destaqueLuz} />
              <Stop offset="1" stopColor={tema.destaqueFundo} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${brilho})`} />
        </Svg>
      </View>
      <Texto variante="suave" style={{ color: tema.destaqueTextoSuave }}>
        {rotulo}
      </Texto>
      {valor !== undefined && (
        <Texto variante="valor" style={{ color: tema.destaqueTexto }}>
          {valor}
        </Texto>
      )}
      {children}
    </View>
  )
}

const estilos = StyleSheet.create({
  caixa: { alignSelf: 'stretch', overflow: 'hidden', borderRadius: 22, padding: 20, gap: 8 },
})
