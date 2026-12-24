import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'

interface Props {
  primeira: boolean
  ultima: boolean
  children: ReactNode
  testID?: string
}

// Um pedaço de um cartão que vem de uma lista paginada: cada item desenha a sua faixa, e a primeira e a
// última fecham o contorno. Sem sombra: cada faixa faria a sua sobre a vizinha.
export function LinhaDoCartao({ primeira, ultima, children, testID }: Props) {
  const { tema } = useMarca()
  return (
    <View
      testID={testID}
      style={[
        estilos.faixa,
        { backgroundColor: tema.cartaoFundo, borderColor: tema.cartaoBorda },
        primeira && estilos.primeira,
        ultima && estilos.ultima,
      ]}
    >
      {children}
    </View>
  )
}

const RAIO = 22

const estilos = StyleSheet.create({
  faixa: { alignSelf: 'stretch', borderLeftWidth: 1, borderRightWidth: 1, paddingHorizontal: 18 },
  primeira: {
    borderTopWidth: 1,
    borderTopLeftRadius: RAIO,
    borderTopRightRadius: RAIO,
    paddingTop: 6,
  },
  ultima: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: RAIO,
    borderBottomRightRadius: RAIO,
    paddingBottom: 6,
  },
})
