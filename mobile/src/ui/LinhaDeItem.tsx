import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps } from 'react'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import type { Tema } from '@/marca/tema'

import { ALVO_MINIMO } from './Botao'
import { Texto } from './Texto'

export type Icone = ComponentProps<typeof Ionicons>['name']

// Acima disto, o número tomaria o lugar do título: desce para baixo dele (RNF-21).
const FONTE_GRANDE = 1.3

interface Props {
  icone: Icone
  titulo: string
  detalhe?: string | readonly string[]
  valor?: string
  corDoValor?: keyof Tema
  aoTocar?: () => void
  /** O que o leitor de tela diz do botão, quando não é a soma dos textos. */
  rotulo?: string
  testID?: string
}

// Uma linha de um cartão: vira botão só quando leva a algum lugar. Os textos podem vir de pessoas: só texto.
export function LinhaDeItem(props: Props) {
  const { icone, titulo, detalhe = [], valor, corDoValor = 'texto', aoTocar, rotulo, testID } = props
  const { tema } = useMarca()
  const { fontScale } = useWindowDimensions()
  const detalhes = typeof detalhe === 'string' ? [detalhe] : detalhe
  const numero = valor !== undefined && (
    <Texto
      variante="numero"
      numberOfLines={1}
      adjustsFontSizeToFit
      style={[estilos.numero, { color: tema[corDoValor] }]}
    >
      {valor}
    </Texto>
  )
  const embaixo = fontScale > FONTE_GRANDE
  const conteudo = (
    <>
      <View
        testID={testID && `${testID}-icone`}
        style={[estilos.icone, { backgroundColor: tema.cartaoSutil }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Ionicons name={icone} size={20} color={tema.textoDestaque} />
      </View>
      <View style={estilos.meio}>
        <Texto>{titulo}</Texto>
        {detalhes.map((texto) => (
          <Texto key={texto} variante="suave">
            {texto}
          </Texto>
        ))}
        {embaixo && numero}
      </View>
      {!embaixo && numero}
    </>
  )
  if (!aoTocar) {
    return (
      <View testID={testID} style={estilos.linha}>
        {conteudo}
      </View>
    )
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={rotulo ?? [titulo, ...detalhes, valor].filter(Boolean).join(', ')}
      onPress={aoTocar}
      style={estilos.linha}
    >
      {conteudo}
      {valor === undefined && <Ionicons name="chevron-forward" size={18} color={tema.textoSuave} />}
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: ALVO_MINIMO,
    paddingVertical: 12,
  },
  icone: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  meio: { flex: 1 },
  numero: { flexShrink: 0, maxWidth: '50%' },
})
