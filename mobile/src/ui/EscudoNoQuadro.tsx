import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { Escudo } from './Escudo'
import { Filete } from './Filete'
import { Luz } from './Luz'

// O escudo do clube na luz do destaque, para as telas de quem ainda não entrou.
export function EscudoNoQuadro({ testID }: { testID?: string }) {
  const { tema } = useMarca()
  return (
    <View
      testID={testID}
      style={[estilos.quadro, { backgroundColor: tema.destaqueFundo, borderColor: tema.destaqueBorda }]}
    >
      <Luz
        testID={testID && `${testID}-luz`}
        fundo={tema.destaqueFundo}
        focos={[{ cor: tema.destaqueLuz, cx: 0, cy: 0, rx: 360, ry: 220, alcance: 0.72 }]}
      />
      <Filete cor={tema.destaqueFilete} />
      <Escudo tamanho={52} />
    </View>
  )
}

const estilos = StyleSheet.create({
  quadro: { overflow: 'hidden', borderWidth: 1, borderRadius: 28, padding: 22 },
})
