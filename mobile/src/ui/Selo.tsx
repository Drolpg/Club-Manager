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
  marca: 'textoDestaque',
}

// O contorno leva a cor do tom a 45%, em hexadecimal.
const OPACIDADE_DO_CONTORNO = '73'

interface Props {
  texto: string
  tom: Tom
  rotulo?: string
  testID?: string
}

// A situação está sempre escrita, nunca só na cor; a API garante o contraste de cada tom (RNF-21).
export function Selo({ texto, tom, rotulo, testID }: Props) {
  const { tema } = useMarca()
  const cor = tema[COR_DO_TOM[tom]]
  return (
    <View
      style={[estilos.selo, { borderColor: `${cor}${OPACIDADE_DO_CONTORNO}` }]}
      accessible
      accessibilityLabel={rotulo ?? texto}
      testID={testID}
    >
      <Texto variante="forte" style={[estilos.texto, { color: cor }]}>
        {texto}
      </Texto>
    </View>
  )
}

const estilos = StyleSheet.create({
  selo: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  texto: { fontSize: 12 },
})
