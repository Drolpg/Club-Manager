import { StyleSheet, View } from 'react-native'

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

/**
 * Uma barra repartida em duas partes (RF-168). O desenho é decorativo e fica fora da leitura: os valores já
 * estão escritos ao lado (RNF-21). No destaque, a primeira parte leva a cor de texto do clube e brilha, e a
 * legenda sai: a linha de baixo já diz os valores.
 */
export function BarraRepartida({
  series,
  testID,
  noDestaque = false,
}: {
  series: readonly [Serie, Serie]
  testID: string
  noDestaque?: boolean
}) {
  const { tema, marcaNoDestaque } = useMarca()
  const partes = series.map((serie, indice) => {
    const daMarca = noDestaque && indice === 0
    const cor = daMarca ? marcaNoDestaque : tema[serie.cor]
    const brilho = daMarca && { boxShadow: `0px 0px 16px -2px ${cor}` }
    return (
      <View
        key={serie.nome}
        testID={`${testID}-parte-${indice}`}
        style={[estilos.parte, { flexGrow: serie.parte, backgroundColor: cor }, brilho]}
      />
    )
  })
  return (
    <View style={estilos.grafico}>
      <View
        testID={testID}
        style={estilos.barra}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {partes}
      </View>
      {!noDestaque && (
        <View style={estilos.legenda}>
          {series.map((serie) => (
            <View key={serie.nome} style={estilos.item}>
              <View style={[estilos.marca, { backgroundColor: tema[serie.cor] }]} />
              <Texto variante="suave">{serie.nome}</Texto>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  grafico: { gap: 10, alignSelf: 'stretch' },
  barra: { flexDirection: 'row', height: 10, gap: 3 },
  parte: { flexBasis: 0, borderRadius: 9 },
  legenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  marca: { width: 10, height: 10, borderRadius: 5 },
})
