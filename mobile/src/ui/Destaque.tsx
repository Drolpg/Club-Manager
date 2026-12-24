import { useId, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { useMarca } from '@/marca/ProvedorDeMarca'

import { useSombraDoCartao } from './Cartao'
import { Luz } from './Luz'
import { Texto } from './Texto'

// O cartão do número principal da tela. As cores vêm prontas da API, com o contraste garantido no pior ponto
// da luz (RNF-21): aqui nada é calculado.
export function Destaque({
  topo,
  rotulo,
  valor,
  centrado = false,
  children,
  testID,
}: {
  /** O que vem antes do rótulo e do valor. */
  topo?: ReactNode
  rotulo?: string
  valor?: string
  /** O número maior e no meio, para a tela em que ele é o assunto. */
  centrado?: boolean
  children?: ReactNode
  testID?: string
}) {
  const { tema } = useMarca()
  const boxShadow = useSombraDoCartao()
  return (
    <View
      testID={testID}
      style={[
        estilos.caixa,
        centrado && estilos.caixaCentrada,
        { backgroundColor: tema.destaqueFundo, borderColor: tema.destaqueBorda, boxShadow },
      ]}
    >
      <Luz
        testID={testID && `${testID}-luz`}
        fundo={tema.destaqueFundo}
        focos={[{ cor: tema.destaqueLuz, cx: 0, cy: 0, rx: 360, ry: 220, alcance: 0.72 }]}
      />
      <Filete cor={tema.destaqueFilete} testID={testID && `${testID}-filete`} />
      {topo}
      {rotulo !== undefined && (
        <Texto
          variante="suave"
          style={[{ color: tema.destaqueTextoSuave }, centrado && estilos.centrado]}
        >
          {rotulo}
        </Texto>
      )}
      {valor !== undefined && (
        // Um número nunca quebra a linha: encolhe.
        <Texto
          variante="valor"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[{ color: tema.destaqueTexto }, centrado && [estilos.centrado, estilos.valorCentrado]]}
        >
          {valor}
        </Texto>
      )}
      {children}
    </View>
  )
}

// O risco de luz no topo do cartão, que some nas pontas. Decorativo, como a luz.
function Filete({ cor, testID }: { cor: string; testID?: string }) {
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
  caixa: { alignSelf: 'stretch', overflow: 'hidden', borderWidth: 1, borderRadius: 22, padding: 20 },
  caixaCentrada: { paddingVertical: 26, paddingHorizontal: 20 },
  centrado: { textAlign: 'center' },
  valorCentrado: { fontSize: 54, letterSpacing: -0.81 },
  filete: { position: 'absolute', top: 0, left: 24, right: 24, height: 1 },
})
