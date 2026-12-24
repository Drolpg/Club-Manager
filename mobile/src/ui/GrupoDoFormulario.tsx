import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { Secao } from './Secao'
import { Texto } from './Texto'

interface Props {
  titulo: string
  /** Um cartão com título; sem isto, o formulário já está dentro de um. */
  emCartao?: boolean
  testID?: string
  children: ReactNode
}

// Uma parte de um formulário: o título e o que se preenche nela.
export function GrupoDoFormulario({ titulo, emCartao = false, testID, children }: Props) {
  if (emCartao) {
    return (
      <View testID={testID}>
        <Secao titulo={titulo} testID={testID && `${testID}-cartao`}>
          {children}
        </Secao>
      </View>
    )
  }
  return (
    <View testID={testID} style={estilos.grupo}>
      <Texto variante="forte">{titulo}</Texto>
      {children}
    </View>
  )
}

const estilos = StyleSheet.create({ grupo: { gap: 8 } })
