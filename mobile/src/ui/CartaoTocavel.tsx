import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'

import { ALVO_MINIMO } from './Botao'
import { Cartao } from './Cartao'
import { Tocavel } from './Tocavel'

interface Props {
  /** Reúne os dados do item para o leitor de tela (RNF-21). */
  rotulo: string
  aoTocar: () => void
  children: ReactNode
  testID?: string
}

// Um item de lista que é um cartão inteiro e abre o próprio detalhe.
export function CartaoTocavel({ rotulo, aoTocar, children, testID }: Props) {
  return (
    <Tocavel
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      aoTocar={aoTocar}
      style={({ pressed }) => [estilos.item, pressed && estilos.pressionado]}
    >
      <Cartao>{children}</Cartao>
    </Tocavel>
  )
}

const estilos = StyleSheet.create({
  item: { alignSelf: 'stretch', minHeight: ALVO_MINIMO },
  pressionado: { opacity: 0.85 },
})
