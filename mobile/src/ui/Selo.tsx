import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import type { Tema } from '@/marca/tema'

import { Texto } from './Texto'

type Tom = 'neutro' | 'ok' | 'aviso' | 'erro' | 'marca'

const COR_DO_TOM: Record<Tom, keyof Tema> = {
  neutro: 'textoSuave',
  ok: 'ok',
  aviso: 'aviso',
  erro: 'erro',
  marca: 'marcaPrimaria',
}

interface Props {
  texto: string
  tom: Tom
  rotulo?: string
  testID?: string
}

// A cor fica só na marca ao lado do texto: o texto mantém a cor de sempre, e o contraste não muda (RNF-21).
export function Selo({ texto, tom, rotulo, testID }: Props) {
  const { tema } = useMarca()
  return (
    <View style={estilos.selo} accessible accessibilityLabel={rotulo ?? texto} testID={testID}>
      <View style={[estilos.marca, { backgroundColor: tema[COR_DO_TOM[tom]] }]} />
      <Texto variante="forte">{texto}</Texto>
    </View>
  )
}

const estilos = StyleSheet.create({
  selo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  marca: { width: 10, height: 10, borderRadius: 5 },
})
