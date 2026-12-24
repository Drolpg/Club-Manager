import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'

import { Destaque } from './Destaque'
import { Selo } from './Selo'
import { Texto } from './Texto'

interface SeloDoDetalhe {
  texto: string
  tom: Parameters<typeof Selo>[0]['tom']
  /** Lido no lugar do texto; sem ele, "Situação: x". */
  rotulo?: string
  testID?: string
}

interface Props {
  selos?: readonly SeloDoDetalhe[]
  titulo: string
  /** O que o número é, quando não é óbvio. */
  rotuloDoValor?: string
  valor?: string
  detalhes?: readonly string[]
  testID?: string
}

// O alto de uma tela de detalhe, num olhar: a situação, o título e, quando há, o valor.
export function DestaqueDoDetalhe(props: Props) {
  const { selos = [], titulo, rotuloDoValor, valor, detalhes = [], testID } = props
  const { tema } = useMarca()
  return (
    <Destaque
      testID={testID}
      rotulo={rotuloDoValor}
      valor={valor}
      topo={
        <View style={estilos.topo}>
          {selos.length > 0 && (
            <View style={estilos.selos}>
              {selos.map((selo) => (
                <Selo
                  key={selo.texto}
                  texto={selo.texto}
                  tom={selo.tom}
                  rotulo={selo.rotulo ?? TEXTOS.seloDeSituacao(selo.texto)}
                  noDestaque
                  testID={selo.testID}
                />
              ))}
            </View>
          )}
          <Texto variante="saudacao" accessibilityRole="header" style={{ color: tema.destaqueTexto }}>
            {titulo}
          </Texto>
        </View>
      }
    >
      {detalhes.map((texto) => (
        <Texto key={texto} variante="suave" style={{ color: tema.destaqueTextoSuave }}>
          {texto}
        </Texto>
      ))}
    </Destaque>
  )
}

const estilos = StyleSheet.create({
  topo: { gap: 14 },
  selos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})
