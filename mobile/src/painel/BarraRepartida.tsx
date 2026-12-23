import { StyleSheet, View } from 'react-native'
import Svg, { Rect } from 'react-native-svg'

import { useMarca } from '@/marca/ProvedorDeMarca'
import type { Tema } from '@/marca/tema'
import { Texto } from '@/ui'

export interface Serie {
  nome: string
  // A cor é fixa por série, nunca escolhida pelo valor.
  cor: keyof Tema
  // A largura em milésimos, como a API manda.
  parte: number
}

const TOTAL = 1000
const ALTURA = 12

/**
 * Uma barra repartida em duas partes, com a legenda em texto (RF-168). O desenho é decorativo e fica fora da
 * leitura: os valores já estão escritos ao lado (RNF-21).
 */
export function BarraRepartida({
  series,
  testID,
  noDestaque = false,
}: {
  series: readonly [Serie, Serie]
  testID: string
  // Dentro do destaque, escuro em qualquer tema, a legenda usa o texto dele.
  noDestaque?: boolean
}) {
  const { tema } = useMarca()
  const [primeira, segunda] = series
  return (
    <View style={estilos.grafico}>
      <View testID={testID} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height={ALTURA} viewBox={`0 0 ${TOTAL} 1`} preserveAspectRatio="none">
          <Rect
            testID={`${testID}-parte-0`}
            x={0}
            y={0}
            width={primeira.parte}
            height={1}
            fill={tema[primeira.cor]}
          />
          <Rect
            testID={`${testID}-parte-1`}
            x={primeira.parte}
            y={0}
            width={segunda.parte}
            height={1}
            fill={tema[segunda.cor]}
          />
        </Svg>
      </View>
      <View style={estilos.legenda}>
        {series.map((serie) => (
          <View key={serie.nome} style={estilos.item}>
            <View style={[estilos.quadrado, { backgroundColor: tema[serie.cor] }]} />
            <Texto variante="suave" style={noDestaque && { color: tema.destaqueTextoSuave }}>
              {serie.nome}
            </Texto>
          </View>
        ))}
      </View>
    </View>
  )
}

const estilos = StyleSheet.create({
  grafico: { gap: 8, alignSelf: 'stretch' },
  legenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  quadrado: { width: 12, height: 12, borderRadius: 2 },
})
